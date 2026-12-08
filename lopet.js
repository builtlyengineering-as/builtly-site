/* www.builtly.ai: løpet ved siden av «Fra tomt til overlevering» på forsiden. Kilde: tools/nettsted/lopet.js.
   Én tomt går gjennom de fire modulene under, og alt som vises er regnet av regnemotoren bak demoene (tomt.js):
     01  Tomten måles: arealet summeres hjørne for hjørne, og byggegrensen trekkes inn fra tomtegrensen.
     02  Volumene fra skissen reiser seg, og skyggene følger sola gjennom dagen (jevndøgn, 63,4° nord).
     03  Husene bygges etasje for etasje, og boligene telles etter hvert som etasjene står.
     04  Boligene selges én for én, til den siste er solgt.
   Så begynner det på nytt med en annen tomt eller et annet grep. Tomtene er eksempeltomtene fra demoene, og
   skissen er forenklet slik tomt.js sier: ingen planregler, naboer eller terreng. Salget er en illustrasjon.
   De tre ordene på lerretet (BYA, boliger, solgt) hentes fra elementene inne i <canvas>, så de går gjennom
   oversettelsen som all annen tekst. Pekeren flytter sola. Står stille ved redusert bevegelse. */
(function () {
  'use strict';
  var T = window.BuiltlyTomt, lerret = document.querySelector('[data-lopet]');
  if (!T || !lerret || !lerret.getContext) return;
  var ctx = lerret.getContext('2d');
  var rolig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SKRIFT = (getComputedStyle(document.documentElement).getPropertyValue('--font-mono') || '').trim() || 'Menlo, Consolas, monospace';
  var W = 0, H = 0, PT = 9.5, komma = true;

  var VARIANTER = [
    { tomt: 'A', nabo: 'B', p: { typologi: 'blokk', maal: 'bya', bya: 25, etasjer: 5, avstand: 4 } },
    { tomt: 'AB', nabo: null, p: { typologi: 'blokk', maal: 'bya', bya: 28, etasjer: 4, avstand: 4, grontdrag: true } },
    { tomt: 'A', nabo: 'B', p: { typologi: 'miks', maal: 'bya', bya: 30, etasjer: 4, avstand: 4 } }
  ];
  var FASER = [4, 6, 5, 5.5, 2.5];                         // sekunder: måle, vurdere, bygge, selge, hvile
  var RUNDE = FASER[0] + FASER[1] + FASER[2] + FASER[3] + FASER[4];
  var GRUNNVINKEL = -17 * Math.PI / 180;

  function blekk(a) { return 'rgba(19,24,32,' + a.toFixed(3) + ')'; }
  function turkis(a) { return 'rgba(13,148,136,' + a.toFixed(3) + ')'; }
  function rav(a) { return 'rgba(166,104,6,' + a.toFixed(3) + ')'; }
  function klem(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function myk(t) { t = klem(t); return t * t * (3 - 2 * t); }
  function heltall(v) {
    var s = String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, komma ? '\u00A0' : ',');
    return s;
  }
  function desimal(v, d) { var s = v.toFixed(d); return komma ? s.replace('.', ',') : s; }

  // Ordene fra elementene inne i lerretet. Leses på nytt innimellom, fordi språkbyttet endrer dem.
  var ORD = { bya: 'BYA', boliger: 'boliger', solgt: 'solgt' };
  function lesOrd() {
    var el = lerret.querySelectorAll('[data-l]'), i, t;
    for (i = 0; i < el.length; i++) { t = (el[i].textContent || '').trim(); if (t) ORD[el[i].getAttribute('data-l')] = t; }
    komma = /^(no|nb|nn|sv|da|fi|de)/i.test(document.documentElement.lang || '');
  }

  // Alt som er likt gjennom en runde regnes én gang: skissen, omkretsen, boligene per hus og rekkefølgen de selges i.
  var V = null;
  function lagVariant(nr) {
    var v = VARIANTER[nr % VARIANTER.length], ring = T.motsols(T.TOMTER[v.tomt].ring), sk = T.skisse(ring, v.p), i, j, n, b, a, sum = 0, rest = [], fro = 7919 * (nr + 1);
    var o = { nr: nr, ring: ring, nabo: v.nabo ? T.TOMTER[v.nabo].ring : null, navn: T.TOMTER[v.tomt].gnrbnr.replace(/ og /g, ' \u00B7 '), sk: sk, areal: T.areal(ring), p: v.p,
      inn: T.innrykk(ring, v.p.avstand), tyngde: T.tyngde(ring), lengder: [], omkrets: 0, bygg: [], celler: [], hoyest: 0 };
    for (i = 0; i < ring.length; i++) { a = ring[i]; b = ring[(i + 1) % ring.length]; n = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); o.lengder.push(n); o.omkrets += n; }
    // Boligene fordeles på husene etter bruksarealet, med største rest, så summen er skissens eget tall.
    var N = sk.tall.boliger, bra = 0, andel = [];
    sk.bygg.forEach(function (h) { bra += h.typ === 'rekkehus' ? 0 : h.lengde * h.dybde * h.etasjer; if (h.typ === 'rekkehus') N -= h.enheter; });
    sk.bygg.forEach(function (h, k) {
      var e = h.typ === 'rekkehus' ? h.enheter : Math.floor(N * h.lengde * h.dybde * h.etasjer / (bra || 1));
      if (h.typ !== 'rekkehus') { sum += e; rest.push([N * h.lengde * h.dybde * h.etasjer / (bra || 1) - e, k]); }
      andel[k] = e;
    });
    rest.sort(function (x, y) { return y[0] - x[0]; });
    for (i = 0; i < rest.length && sum < N; i++, sum++) andel[rest[i][1]]++;
    sk.bygg.forEach(function (h, k) {
      var et = h.typ === 'rekkehus' ? 1 : h.etasjer, per = Math.max(1, Math.ceil(andel[k] / et)), igjen = andel[k], e, c;
      o.bygg.push({ h: h, enheter: andel[k], per: per, etasjer: et, start: 0.12 * (k % 4) });
      if (h.hoyde > o.hoyest) o.hoyest = h.hoyde;
      for (e = 0; e < et && igjen > 0; e++) for (c = 0; c < per && igjen > 0; c++, igjen--) o.celler.push({ b: k, e: e, c: c, tur: 0 });
    });
    for (i = o.celler.length - 1; i > 0; i--) {             // salgsrekkefølgen: stokket med fast frø, lik for alle
      fro = (fro * 1664525 + 1013904223) >>> 0; j = fro % (i + 1);
      n = o.celler[i]; o.celler[i] = o.celler[j]; o.celler[j] = n;
    }
    for (i = 0; i < o.celler.length; i++) o.celler[i].tur = i;
    o.boliger = o.celler.length;
    return o;
  }

  // Projeksjonen: planen dreid litt, sett skrått ovenfra. Svaret legges i PX og PY, og dybden returneres.
  var PX = 0, PY = 0, cs = 1, sn = 0, maal = 1, ox = 0, oy = 0;
  function pr(x, y, z) {
    var dx = x - V.tyngde[0], dy = y - V.tyngde[1], xr = dx * cs - dy * sn, yr = dx * sn + dy * cs;
    PX = ox + xr * maal; PY = oy - yr * maal * 0.5 - z * maal * 0.8;
    return yr;
  }
  function sti(ring, z) {
    ctx.beginPath();
    for (var i = 0; i < ring.length; i++) { pr(ring[i][0], ring[i][1], z || 0); if (i) ctx.lineTo(PX, PY); else ctx.moveTo(PX, PY); }
    ctx.closePath();
  }
  function ramme(vinkel) {
    var i, r = V.ring, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, dx, dy, xr, yr, topp = 30, bunn = 26;
    cs = Math.cos(GRUNNVINKEL); sn = Math.sin(GRUNNVINKEL);  // rammen måles i grunnstillingen, så målestokken står stille mens bildet dreier
    for (i = 0; i < r.length; i++) {
      dx = r[i][0] - V.tyngde[0]; dy = r[i][1] - V.tyngde[1]; xr = dx * cs - dy * sn; yr = (dx * sn + dy * cs) * 0.5;
      if (xr < x0) x0 = xr; if (xr > x1) x1 = xr; if (yr < y0) y0 = yr; if (yr > y1) y1 = yr;
    }
    maal = 0.95 * Math.min((W - 28) / (x1 - x0), (H - topp - bunn - 10) / (y1 - y0 + V.hoyest * 0.8));
    ox = W / 2 - (x0 + x1) / 2 * maal;
    oy = topp + 5 + V.hoyest * 0.8 * maal + y1 * maal + ((H - topp - bunn - 10) - (y1 - y0 + V.hoyest * 0.8) * maal) / 2;
    cs = Math.cos(vinkel); sn = Math.sin(vinkel);
  }

  var tid = 0, bilder = 0, forrige = 0, bilde = 0, synlig = true;
  var mus = { u: 0.5, mu: 0.5, paa: 0, styrke: 0 };
  var sorter = [];

  // Ett hus: skyggevolumet til full høyde, det som er bygget som fast kropp, og boligene på den lengste synlige veggen.
  function tegnHus(B, hoyde, bygget, solgt, a) {
    var h = B.h, r = h.ring, n = r.length, i, e, c, p0, p1, synligVegg = [], lengst = -1, ll = 0, z = h.hoyde * bygget, f, ux, uy, k, celle, eh;
    if (hoyde <= 0.01) return;
    for (i = 0; i < n; i++) {                               // en vegg er synlig når den vender mot betrakteren
      p0 = r[i]; p1 = r[(i + 1) % n];
      ux = (p1[0] - p0[0]) * cs - (p1[1] - p0[1]) * sn; uy = (p1[0] - p0[0]) * sn + (p1[1] - p0[1]) * cs;
      if (ux > 0) { synligVegg.push(i); f = ux * ux + uy * uy; if (f > ll) { ll = f; lengst = i; } }
    }
    if (hoyde > z + 0.05) {                                  // volumet som ennå ikke er bygget: bare kantene
      ctx.strokeStyle = blekk(0.22 * a); ctx.lineWidth = 1;
      sti(r, hoyde); ctx.stroke();
      ctx.beginPath();
      for (i = 0; i < n; i++) { pr(r[i][0], r[i][1], z); ctx.moveTo(PX, PY); pr(r[i][0], r[i][1], hoyde); ctx.lineTo(PX, PY); }
      ctx.stroke();
      if (z < 0.05) { ctx.fillStyle = turkis(0.07 * a); sti(r, 0); ctx.fill(); ctx.strokeStyle = turkis(0.5 * a); ctx.stroke(); }
    }
    if (z < 0.05) return;
    for (k = 0; k < synligVegg.length; k++) {
      i = synligVegg[k]; p0 = r[i]; p1 = r[(i + 1) % n];
      ctx.beginPath(); pr(p0[0], p0[1], 0); ctx.moveTo(PX, PY); pr(p1[0], p1[1], 0); ctx.lineTo(PX, PY); pr(p1[0], p1[1], z); ctx.lineTo(PX, PY); pr(p0[0], p0[1], z); ctx.lineTo(PX, PY); ctx.closePath();
      ctx.fillStyle = 'rgba(' + (i === lengst ? '250,250,247,' : '232,229,220,') + (0.96 * a).toFixed(3) + ')'; ctx.fill();
      ctx.strokeStyle = blekk(0.42 * a); ctx.lineWidth = 1; ctx.stroke();
    }
    sti(r, z); ctx.fillStyle = 'rgba(244,242,235,' + (0.98 * a).toFixed(3) + ')'; ctx.fill(); ctx.strokeStyle = blekk(0.5 * a); ctx.stroke();
    if (lengst < 0) return;
    p0 = r[lengst]; p1 = r[(lengst + 1) % n]; eh = h.hoyde / B.etasjer;
    ctx.strokeStyle = blekk(0.13 * a); ctx.beginPath();     // etasjeskillene på den lengste veggen
    for (e = 1; e * eh < z - 0.05; e++) { pr(p0[0], p0[1], e * eh); ctx.moveTo(PX, PY); pr(p1[0], p1[1], e * eh); ctx.lineTo(PX, PY); }
    ctx.stroke();
    if (solgt <= 0) return;
    ctx.fillStyle = turkis(0.62 * a);
    for (k = 0; k < V.celler.length; k++) {
      celle = V.celler[k];
      if (V.bygg[celle.b] !== B || celle.tur >= solgt) continue;
      e = celle.e; c = celle.c;
      ctx.beginPath();
      f = (c + 0.14) / B.per; pr(p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, (e + 0.2) * eh); ctx.moveTo(PX, PY);
      pr(p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, (e + 0.82) * eh); ctx.lineTo(PX, PY);
      f = (c + 0.86) / B.per; pr(p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, (e + 0.82) * eh); ctx.lineTo(PX, PY);
      pr(p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, (e + 0.2) * eh); ctx.lineTo(PX, PY);
      ctx.closePath(); ctx.fill();
    }
  }

  function tegn() {
    var nr = Math.floor(tid / RUNDE), tl = tid - nr * RUNDE, f1, f2, f3, f4, ut, a, i, j, r, s, d, u, x, y, klokke, sol, del, fase, fot, bygd = 0, solgt, B, hoyde, bygget, t, w;
    if (!V || V.nr !== nr) V = lagVariant(nr);
    if (bilder % 60 === 0) lesOrd();
    f1 = klem(tl / FASER[0]); f2 = klem((tl - FASER[0]) / FASER[1]); f3 = klem((tl - FASER[0] - FASER[1]) / FASER[2]);
    f4 = klem((tl - FASER[0] - FASER[1] - FASER[2]) / FASER[3]);
    ut = klem((RUNDE - tl) / 0.7); a = myk(Math.min(ut, tl / 0.5 + (rolig ? 1 : 0)));          // runden glir ut og neste glir inn
    fase = f1 < 1 ? 0 : (f2 < 1 ? 1 : (f3 < 1 ? 2 : 3));
    ramme(GRUNNVINKEL + 5 * Math.sin(tid * 0.16) * Math.PI / 180);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textBaseline = 'alphabetic';
    ctx.font = PT + 'px ' + SKRIFT;

    // Naboen, tomtegrensen som tegnes mens arealet summeres, og byggegrensen innenfor.
    r = V.ring;
    if (V.nabo) { sti(V.nabo, 0); ctx.strokeStyle = blekk(0.13 * a); ctx.lineWidth = 1; ctx.stroke(); }
    u = myk(f1 / 0.72) * V.omkrets; del = [r[0]]; d = 0;
    for (i = 0; i < r.length && d < u; i++) {
      s = Math.min(1, (u - d) / V.lengder[i]); j = (i + 1) % r.length;
      del.push([r[i][0] + (r[j][0] - r[i][0]) * s, r[i][1] + (r[j][1] - r[i][1]) * s]); d += V.lengder[i];
    }
    if (f1 >= 0.72) { sti(r, 0); ctx.fillStyle = 'rgba(250,250,247,' + (0.55 * a * myk((f1 - 0.72) / 0.2)).toFixed(3) + ')'; ctx.fill(); }
    else if (del.length > 2) { sti(del, 0); ctx.fillStyle = turkis(0.07 * a); ctx.fill(); }
    ctx.beginPath();
    for (i = 0; i < del.length; i++) { pr(del[i][0], del[i][1], 0); if (i) ctx.lineTo(PX, PY); else ctx.moveTo(PX, PY); }
    ctx.strokeStyle = blekk(0.62 * a); ctx.lineWidth = 1.2; ctx.stroke();
    if (f1 < 0.72) {
      x = PX; y = PY; ctx.fillStyle = turkis(0.95 * a); ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.strokeStyle = turkis(0.3 * a); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); pr(r[0][0], r[0][1], 0); ctx.lineTo(PX, PY); ctx.stroke();
    }
    ctx.fillStyle = blekk(0.55 * a);
    for (i = 0; i < del.length - (f1 < 0.72 ? 1 : 0) && i < r.length; i++) { pr(r[i][0], r[i][1], 0); ctx.fillRect(PX - 1.5, PY - 1.5, 3, 3); }
    if (f1 > 0.74 && V.inn && V.inn.length > 2) {
      sti(V.inn, 0); ctx.setLineDash([3, 3]); ctx.strokeStyle = turkis(0.55 * a * myk((f1 - 0.74) / 0.2)); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    }
    for (i = 0; i < V.sk.frie.length && fase > 0; i++) { sti(V.sk.frie[i], 0); ctx.fillStyle = turkis(0.10 * a * myk(f2 / 0.3)); ctx.fill(); }

    // Sola: gjennom dagen i fase 02, rolig videre etterpå. Pekeren tar over når den er på lerretet.
    klokke = fase < 1 ? 9 : (fase === 1 ? 9 + 7 * f2 : 12.5 + 3.5 * Math.cos((tl - FASER[0] - FASER[1]) * 0.45));
    klokke += (8.5 + 8 * mus.u - klokke) * mus.styrke;
    sol = T.sol(T.STUDIE.bredde, 'jevndogn', klokke);

    // Husene bakfra og fram: skyggene først, så kroppene.
    sorter.length = 0;
    for (i = 0; i < V.bygg.length; i++) { t = T.tyngde(V.bygg[i].h.ring); sorter.push([pr(t[0], t[1], 0), i]); }
    sorter.sort(function (p, q) { return q[0] - p[0]; });
    solgt = Math.floor(myk(f4) * V.boliger + 1e-6);
    if (fase > 0) {
      ctx.fillStyle = blekk(0.075 * a);
      for (i = 0; i < V.bygg.length; i++) {
        B = V.bygg[i]; hoyde = B.h.hoyde * myk((f2 - B.start * 0.6) / 0.45);
        if (hoyde > 0.2) { s = T.skygge({ ring: B.h.ring, hoyde: hoyde }, sol); if (s) { sti(s, 0); ctx.fill(); } }
      }
      for (j = 0; j < sorter.length; j++) {
        B = V.bygg[sorter[j][1]];
        hoyde = B.h.hoyde * myk((f2 - B.start * 0.6) / 0.45);
        bygget = fase < 2 ? 0 : Math.min(B.etasjer, Math.floor(klem((f3 - B.start * 0.5) / 0.75) * B.etasjer + 1e-6)) / B.etasjer;
        bygd += Math.min(B.enheter, Math.round(bygget * B.etasjer) * B.per);
        tegnHus(B, hoyde, bygget, solgt, a);
      }
    }

    // Øverst: de fire stegene, eiendommen og klokka. Nederst: tallene, som fylles inn etter hvert som de er regnet.
    for (i = 0; i < 4; i++) {
      x = i * 34; ctx.fillStyle = i === fase ? turkis(0.95) : blekk(i < fase ? 0.55 : 0.26); ctx.textAlign = 'left';
      ctx.fillText('0' + (i + 1), x, 10);
      ctx.fillStyle = blekk(0.14); ctx.fillRect(x, 15, 24, 1);
      w = i < fase ? 1 : (i === fase ? [f1, f2, f3, f4][i] : 0);
      if (w > 0) { ctx.fillStyle = turkis(0.85); ctx.fillRect(x, 14.5, 24 * w, 2); }
    }
    ctx.textAlign = 'right'; ctx.fillStyle = blekk(0.42 * a); ctx.fillText(V.navn, W, 10);
    if (fase > 0) {
      t = Math.floor(klokke) + ':' + (klokke % 1 < 0.5 ? '00' : '30'); if (klokke < 10) t = '0' + t;
      ctx.fillStyle = rav(0.9 * a); ctx.fillText(t, W, 24);
      w = ctx.measureText(t).width; x = W - w - 9; y = 20.5;
      ctx.strokeStyle = rav(0.9 * a); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); for (i = 0; i < 8; i++) { ctx.moveTo(x + 4.2 * Math.cos(i * 0.7854), y + 4.2 * Math.sin(i * 0.7854)); ctx.lineTo(x + 6 * Math.cos(i * 0.7854), y + 6 * Math.sin(i * 0.7854)); } ctx.stroke();
    }
    fot = 0;
    for (i = 0; i < V.bygg.length; i++) { B = V.bygg[i]; fot += B.h.lengde * B.h.dybde * myk((f2 - B.start * 0.6) / 0.45); }
    del = [
      ['A', heltall(fase > 0 ? V.areal : T.areal(del.length > 2 ? del : [[0, 0], [0, 0], [0, 0]])) + ' m\u00B2', 0],
      [ORD.bya, fase > 0 ? desimal(100 * fot / V.areal, 1) + ' %' : '\u2013', 1],
      [fase > 1 ? heltall(fase > 2 ? V.boliger : bygd) : '\u2013', ORD.boliger, 2],
      [ORD.solgt, fase > 2 ? solgt + '/' + V.boliger : '\u2013', 3]
    ];
    x = 0; y = H - 4; ctx.textAlign = 'left';
    for (i = 0; i < 4; i++) {
      if (i) { ctx.fillStyle = blekk(0.25); ctx.fillText('\u00B7', x, y); x += ctx.measureText('\u00B7').width + (W < 420 ? 5 : 9); }
      j = del[i][2] === 2;                                   // «93 boliger» har tallet først, de andre har ordet først
      ctx.fillStyle = j ? blekk(del[i][2] <= fase ? 0.8 : 0.3) : blekk(0.45); ctx.fillText(del[i][0], x, y); x += ctx.measureText(del[i][0]).width + 5;
      ctx.fillStyle = j ? blekk(0.45) : (del[i][2] === fase ? turkis(0.95) : blekk(del[i][2] < fase ? 0.8 : 0.3)); ctx.fillText(del[i][1], x, y); x += ctx.measureText(del[i][1]).width + (W < 420 ? 5 : 9);
    }
  }

  function maalOpp() {
    var r = lerret.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    lerret.width = Math.round(W * dpr); lerret.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    PT = W < 420 ? 9 : 9.5;
  }

  lerret.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var r = lerret.getBoundingClientRect();
    mus.mu = klem((e.clientX - r.left) / r.width);
    if (!mus.paa) mus.u = mus.mu;
    mus.paa = 1;
  });
  lerret.addEventListener('pointerleave', function () { mus.paa = 0; });

  function steget(naa) {
    bilde = 0;
    if (!synlig || document.hidden) return;
    bilde = requestAnimationFrame(steget);
    if (naa - forrige < 32) return;                        // rundt 30 bilder i sekundet er nok
    var dt = forrige ? Math.min(0.1, (naa - forrige) / 1000) : 0.033;
    forrige = naa;
    tid += dt; bilder++;
    mus.u += (mus.mu - mus.u) * 0.12; mus.styrke += (mus.paa - mus.styrke) * 0.06;
    tegn();
  }
  function start() { if (!bilde && !rolig) { forrige = 0; bilde = requestAnimationFrame(steget); } }

  lerret.classList.add('klar');                            // lerretet tar først plass når skriptet faktisk kjører
  if (rolig) tid = FASER[0] + FASER[1] + FASER[2] + FASER[3] * 0.55;      // stillbildet: bygget, og godt i gang med salget
  maalOpp(); lesOrd(); tegn();
  var vent;
  function maalPaaNytt() {
    clearTimeout(vent);
    vent = setTimeout(function () {
      var r = lerret.getBoundingClientRect();
      if (Math.round(r.width) === W && Math.round(r.height) === H) return;
      maalOpp(); tegn();
    }, 120);
  }
  window.addEventListener('resize', maalPaaNytt);
  if ('ResizeObserver' in window) new ResizeObserver(maalPaaNytt).observe(lerret);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { lesOrd(); tegn(); });
  window.addEventListener('load', function () { setTimeout(function () { lesOrd(); tegn(); }, 400); });
  if (rolig) return;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (inn) { synlig = inn[0].isIntersecting; if (synlig) start(); }, { rootMargin: '80px' }).observe(lerret);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  start();
})();
