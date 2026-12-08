/* www.builtly.ai: terrenget i toppen av forsiden. Kilde: tools/nettsted/terreng.js.
   Ett skalarfelt z(x, y, t) som driver sakte, og fire beregninger på det, alle regnet for hvert bilde:
     1. Høydekurvene z = c, tegnet med marching squares. Hver fjerde er en tellekurve, én er turkis.
     2. Sporpartikler som følger fallinjen dx/dt = −μ∇z (midtpunktsmetoden, RK2), med et kort spor etter seg.
     3. Målepunkter som leser av z, |∇z| og ∇²z med sentrale differanser, og et kryss langs hovedretningene
        til Hesse-matrisen ∇∇z. Armene er lengst der egenverdien er størst, og turkise der den er positiv.
     4. Pekeren er en sonde: den løfter terrenget litt, leser av de samme tre tallene, tegner fallinjen
        derfra den står og skriver fallet Δz langs den.
   Lengdene er i feltets egen enhet (én enhet er bølgelengden til støyen), så tallene er ubenevnte.
   På lerretet står bare symboler og tall, ingen ord. Desimaltegnet følger språket på siden.
   Står stille ved redusert bevegelse, og hviler når toppen er ute av syne eller fanen er skjult. */
(function () {
  var lerret = document.querySelector('[data-terreng]');
  if (!lerret || !lerret.getContext) return;
  var ctx = lerret.getContext('2d');
  var vert = lerret.parentElement;
  var rolig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Perlin-støy i tre dimensjoner (x, y og tid), med fast frø så terrenget er det samme for alle.
  var P = new Uint8Array(512);
  (function () {
    var p = [], i, j, t, fro = 20261208;
    for (i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) {
      fro = (fro * 1664525 + 1013904223) >>> 0;
      j = fro % (i + 1); t = p[i]; p[i] = p[j]; p[j] = t;
    }
    for (i = 0; i < 512; i++) P[i] = p[i & 255];
  })();
  function myk(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function grad3(h, x, y, z) {
    h &= 15;
    var u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  }
  function bl(a, b, t) { return a + t * (b - a); }
  function stoy(x, y, z) {
    var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
    var u = myk(x), v = myk(y), w = myk(z);
    var A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return bl(
      bl(bl(grad3(P[AA], x, y, z), grad3(P[BA], x - 1, y, z), u), bl(grad3(P[AB], x, y - 1, z), grad3(P[BB], x - 1, y - 1, z), u), v),
      bl(bl(grad3(P[AA + 1], x, y, z - 1), grad3(P[BA + 1], x - 1, y, z - 1), u), bl(grad3(P[AB + 1], x, y - 1, z - 1), grad3(P[BB + 1], x - 1, y - 1, z - 1), u), v),
      w);
  }
  // Egen slumpgenerator med fast frø (mulberry32), så partiklene starter likt for alle.
  var slumpFro = 987654321;
  function slump() {
    slumpFro = (slumpFro + 0x6D2B79F5) | 0;
    var t = Math.imul(slumpFro ^ (slumpFro >>> 15), 1 | slumpFro);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  var W = 0, H = 0, steg = 20, kol = 0, rad = 0, felt = null, gx = null, gy = null;
  var E = 460;           // piksler per feltenhet (bølgelengden til støyen)
  var kant = 0;          // høyre kant av innholdsbredden, der tegnforklaringen står
  var SKRIFT = (getComputedStyle(document.documentElement).getPropertyValue('--font-mono') || '').trim() || 'Menlo, Consolas, monospace';

  // Teksten eier flaten: det som ville havnet oppå en linje med tekst eller logostripen, tegnes ikke.
  var sperret = [];
  function maalTekst() {
    var r0 = vert.getBoundingClientRect(), ut = [], gaa, node, omr, bokser, i, b;
    if (document.createTreeWalker && document.createRange) {
      gaa = document.createTreeWalker(vert, NodeFilter.SHOW_TEXT, null);
      omr = document.createRange();
      while ((node = gaa.nextNode())) {
        if (!node.nodeValue || !node.nodeValue.trim()) continue;
        omr.selectNodeContents(node);
        bokser = omr.getClientRects();
        for (i = 0; i < bokser.length; i++) { b = bokser[i]; if (b.width > 1) ut.push([b.left - r0.left, b.top - r0.top, b.right - r0.left, b.bottom - r0.top]); }
      }
    }
    var stripe = vert.querySelector('.medfra');
    if (stripe) { b = stripe.getBoundingClientRect(); ut.push([b.left - r0.left, b.top - r0.top, b.right - r0.left, b.bottom - r0.top]); }
    sperret = ut;
    var inn = vert.querySelector('.w');
    kant = inn ? inn.getBoundingClientRect().right - r0.left - (parseFloat(getComputedStyle(inn).paddingRight) || 0) : W - 24;
  }
  function fri(x, y) {
    for (var i = 0, b; i < sperret.length; i++) { b = sperret[i]; if (x > b[0] - 28 && x < b[2] + 28 && y > b[1] - 22 && y < b[3] + 22) return false; }
    return true;
  }
  function friBoks(x0, y0, x1, y1) { return fri(x0, y0) && fri(x1, y0) && fri(x0, y1) && fri(x1, y1) && fri((x0 + x1) / 2, (y0 + y1) / 2); }

  // Pekeren: målet følger musen, og løftet glir inn og ut så terrenget aldri rykker.
  var mus = { x: 0, y: 0, mx: 0, my: 0, paa: 0, styrke: 0 };
  vert.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var r = vert.getBoundingClientRect();
    mus.mx = e.clientX - r.left; mus.my = e.clientY - r.top;
    if (!mus.paa) { mus.x = mus.mx; mus.y = mus.my; }
    mus.paa = 1;
  });
  vert.addEventListener('pointerleave', function () { mus.paa = 0; });

  var NIVAA = 0.11;      // avstanden mellom kurvene (ekvidistansen)
  var ANTALL = 7;        // kurver på hver side av null
  var BRED = [[0.70, 0.085, 0.0], [0.83, 0.62, 2.3], [0.93, 0.24, 4.1], [0.61, 0.67, 5.6]];    // x, y, fase
  var SMAL = [[0.86, 26, 0.0], [0.90, 0.33, 2.3], [0.92, 0.62, 4.1]];                          // under 900 px. y over 1 er piksler
  var PUNKTER = BRED;
  var R2 = 2 * 170 * 170; // bredden på løftet under pekeren
  var loft = 0;

  // Feltet selv: to oktaver støy som driver, pluss løftet under pekeren. Alt annet er avledet av denne.
  function hoyde(x, y, t) {
    var s = 1 / E;
    var v = stoy(x * s + t * 0.030, y * s * 1.2, t * 0.045) + 0.45 * stoy(x * s * 2.2 + 7.3, y * s * 2.2 + 3.1, t * 0.07);
    if (loft > 0.001) { var dx = x - mus.x, dy = y - mus.y; v += loft * Math.exp(-(dx * dx + dy * dy) / R2); }
    return v;
  }

  function fyllFelt(t) {
    var i, j, n = 0, a, b;
    for (j = 0; j < rad; j++) for (i = 0; i < kol; i++) felt[n++] = hoyde(i * steg, j * steg, t);
    // Gradienten i hvert knutepunkt med sentrale differanser (ensidig i kanten), i z per piksel.
    for (j = 0; j < rad; j++) {
      for (i = 0; i < kol; i++) {
        n = j * kol + i;
        a = i > 0 ? n - 1 : n; b = i < kol - 1 ? n + 1 : n;
        gx[n] = (felt[b] - felt[a]) / ((b - a) * steg);
        a = j > 0 ? n - kol : n; b = j < rad - 1 ? n + kol : n;
        gy[n] = (felt[b] - felt[a]) / (((b - a) / kol) * steg);
      }
    }
  }
  // Gradienten i et vilkårlig punkt, bilineært mellom knutepunktene. Svaret legges i GX og GY.
  var GX = 0, GY = 0;
  function gradient(x, y) {
    var fx = x / steg, fy = y / steg, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0) i = 0; else if (i > kol - 2) i = kol - 2;
    if (j < 0) j = 0; else if (j > rad - 2) j = rad - 2;
    var u = fx - i, v = fy - j, n = j * kol + i;
    if (u < 0) u = 0; else if (u > 1) u = 1;
    if (v < 0) v = 0; else if (v > 1) v = 1;
    GX = bl(bl(gx[n], gx[n + 1], u), bl(gx[n + kol], gx[n + kol + 1], u), v);
    GY = bl(bl(gy[n], gy[n + 1], u), bl(gy[n + kol], gy[n + kol + 1], u), v);
  }

  // Én kurve: gå gjennom rutene og legg linjestykkene der feltet krysser nivået.
  function kurve(L) {
    var i, j, a, b, c, d, n, x, y, t1, t2, t3, t4;
    var i0 = W >= 900 ? Math.floor(0.18 * W / steg) : 0;    // masken i stilarket skjuler de første 20 % på bred skjerm
    ctx.beginPath();
    for (j = 0; j < rad - 1; j++) {
      for (i = i0; i < kol - 1; i++) {
        n = j * kol + i;
        a = felt[n]; b = felt[n + 1]; c = felt[n + kol + 1]; d = felt[n + kol];
        n = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
        if (n === 0 || n === 15) continue;
        x = i * steg; y = j * steg;
        t1 = x + steg * (L - a) / (b - a);        // oppe
        t2 = y + steg * (L - b) / (c - b);        // høyre
        t3 = x + steg * (L - d) / (c - d);        // nede
        t4 = y + steg * (L - a) / (d - a);        // venstre
        switch (n) {
          case 1: case 14: ctx.moveTo(x, t4); ctx.lineTo(t3, y + steg); break;
          case 2: case 13: ctx.moveTo(t3, y + steg); ctx.lineTo(x + steg, t2); break;
          case 3: case 12: ctx.moveTo(x, t4); ctx.lineTo(x + steg, t2); break;
          case 4: case 11: ctx.moveTo(t1, y); ctx.lineTo(x + steg, t2); break;
          case 6: case 9: ctx.moveTo(t1, y); ctx.lineTo(t3, y + steg); break;
          case 7: case 8: ctx.moveTo(x, t4); ctx.lineTo(t1, y); break;
          case 5: ctx.moveTo(x, t4); ctx.lineTo(t1, y); ctx.moveTo(t3, y + steg); ctx.lineTo(x + steg, t2); break;
          case 10: ctx.moveTo(x, t4); ctx.lineTo(t3, y + steg); ctx.moveTo(t1, y); ctx.lineTo(x + steg, t2); break;
        }
      }
    }
    ctx.stroke();
  }

  // ── Sporpartiklene: dx/dt = −μ∇z ──────────────────────────────────────────────────────────────────────
  var korn = [], SPOR = 20, MU = 26;       // MU: piksler per sekund for en gradient på én feltenhet
  function nyttKorn(k) {
    k.x = W * (0.26 + 0.74 * slump()); k.y = H * slump();
    k.alder = 0; k.liv = 3.5 + 4 * slump(); k.teller = 0; k.spor.length = 0;
  }
  function saaKorn() {
    var n = W < 700 ? 18 : (W < 1100 ? 36 : 60), i, k;
    slumpFro = 987654321; korn = [];
    for (i = 0; i < n; i++) { k = { x: 0, y: 0, alder: 0, liv: 1, teller: 0, spor: [] }; nyttKorn(k); k.alder = k.liv * slump() * 0.6; korn.push(k); }
  }
  function flyttKorn(dt) {
    var i, k, mx, my, fart, c = MU * E;
    for (i = 0; i < korn.length; i++) {
      k = korn[i];
      if (k.teller++ % 3 === 0) { k.spor.push(k.x, k.y); if (k.spor.length > 2 * SPOR) k.spor.splice(0, 2); }
      gradient(k.x, k.y);                                   // midtpunktsmetoden: et halvt steg, så hele
      mx = k.x - c * GX * dt * 0.5; my = k.y - c * GY * dt * 0.5;
      gradient(mx, my);
      k.x -= c * GX * dt; k.y -= c * GY * dt;
      fart = c * Math.sqrt(GX * GX + GY * GY);
      k.alder += fart < 3 ? dt * 4 : dt;                    // i en grop er det ingenting igjen å følge
      if (k.alder > k.liv || k.x < -20 || k.x > W + 20 || k.y < -20 || k.y > H + 20) nyttKorn(k);
    }
  }
  var bunker = [[], [], [], [], []];
  function tegnKorn() {
    var i, j, k, n, a, b, x0, y0, x1, y1, form, s;
    for (b = 0; b < 5; b++) bunker[b].length = 0;
    ctx.fillStyle = 'rgba(13,148,136,.75)';
    for (i = 0; i < korn.length; i++) {
      k = korn[i]; s = k.spor; n = s.length / 2;
      form = Math.sin(Math.PI * Math.min(1, k.alder / k.liv));       // glir inn og ut over levetiden
      if (n < 1 || form < 0.02) continue;
      for (j = 0; j < n; j++) {
        x0 = s[2 * j]; y0 = s[2 * j + 1];
        if (j < n - 1) { x1 = s[2 * j + 2]; y1 = s[2 * j + 3]; } else { x1 = k.x; y1 = k.y; }
        if (!fri(x1, y1)) continue;
        a = form * (j + 1) / n; a *= a;
        b = Math.min(4, Math.floor(a * 5));
        bunker[b].push(x0, y0, x1, y1);
      }
      if (form > 0.35 && fri(k.x, k.y)) ctx.fillRect(k.x - 0.9, k.y - 0.9, 1.8, 1.8);
    }
    ctx.lineWidth = 1;
    for (b = 0; b < 5; b++) {
      s = bunker[b]; if (!s.length) continue;
      ctx.strokeStyle = 'rgba(13,148,136,' + (0.08 + 0.13 * b).toFixed(2) + ')';
      ctx.beginPath();
      for (j = 0; j < s.length; j += 4) { ctx.moveTo(s[j], s[j + 1]); ctx.lineTo(s[j + 2], s[j + 3]); }
      ctx.stroke();
    }
  }

  // ── Avlesning i et punkt: z, ∇z og Hesse-matrisen med sentrale differanser, i feltenheter ──────────────
  var M = { z: 0, g: 0, lap: 0, vinkel: 0, l1: 0, l2: 0 };
  function les(x, y, t) {
    var d = 8, f0 = hoyde(x, y, t);
    var fe = hoyde(x + d, y, t), fw = hoyde(x - d, y, t), fs = hoyde(x, y + d, t), fn = hoyde(x, y - d, t);
    var zx = (fe - fw) / (2 * d) * E, zy = (fs - fn) / (2 * d) * E;
    var zxx = (fe - 2 * f0 + fw) / (d * d) * E * E, zyy = (fs - 2 * f0 + fn) / (d * d) * E * E;
    var zxy = (hoyde(x + d, y + d, t) - hoyde(x + d, y - d, t) - hoyde(x - d, y + d, t) + hoyde(x - d, y - d, t)) / (4 * d * d) * E * E;
    var midt = (zxx + zyy) / 2, rot = Math.sqrt((zxx - zyy) * (zxx - zyy) / 4 + zxy * zxy);
    M.z = f0; M.g = Math.sqrt(zx * zx + zy * zy); M.lap = zxx + zyy;
    M.vinkel = 0.5 * Math.atan2(2 * zxy, zxx - zyy);        // retningen til den største egenverdien
    M.l1 = midt + rot; M.l2 = midt - rot;
  }
  // Krysset langs hovedretningene: armen er lengst der egenverdien er størst, turkis der den er positiv.
  function kryss(x, y, alfa) {
    var c = Math.cos(M.vinkel), s = Math.sin(M.vinkel);
    var a = 4.5 + 11 * Math.min(1, Math.abs(M.l1) / 12), b = 4.5 + 11 * Math.min(1, Math.abs(M.l2) / 12);
    ctx.lineWidth = 1;
    ctx.strokeStyle = M.l1 > 0 ? 'rgba(13,148,136,' + (0.85 * alfa).toFixed(3) + ')' : 'rgba(19,24,32,' + (0.42 * alfa).toFixed(3) + ')';
    ctx.beginPath(); ctx.moveTo(x - a * c, y - a * s); ctx.lineTo(x + a * c, y + a * s); ctx.stroke();
    ctx.strokeStyle = M.l2 > 0 ? 'rgba(13,148,136,' + (0.85 * alfa).toFixed(3) + ')' : 'rgba(19,24,32,' + (0.42 * alfa).toFixed(3) + ')';
    ctx.beginPath(); ctx.moveTo(x + b * s, y - b * c); ctx.lineTo(x - b * s, y + b * c); ctx.stroke();
  }
  var komma = false;
  function tall(v, d) {
    var s = Math.abs(v).toFixed(d);
    if (komma) s = s.replace('.', ',');
    return (v < 0 ? '\u2212' : '') + s;
  }
  function tekster() { return [tall(M.z, 3), tall(M.g, 2), tall(M.lap, 1)]; }
  var TEGN = ['z', '|\u2207z|', '\u2207\u00B2z'], TB = 70, TH = 36;       // tabellens bredde og høyde
  // Den lille tabellen ved et punkt: symbolene til venstre, tallene høyrestilt. Tegnes bare der det er fritt.
  function tabell(x, y, verdier, alfa, avstand) {
    var x0 = x + avstand, y0 = y - 12;
    if (x0 + TB > Math.min(W - 8, kant + 4) || !friBoks(x0, y0 - 6, x0 + TB, y0 + TH)) x0 = x - avstand - TB;
    if (x0 < 8 || !friBoks(x0, y0 - 6, x0 + TB, y0 + TH)) return;
    ctx.font = '9.5px ' + SKRIFT; ctx.textBaseline = 'alphabetic';
    for (var i = 0; i < 3; i++) {
      ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(19,24,32,' + (0.40 * alfa).toFixed(3) + ')';
      ctx.fillText(TEGN[i], x0, y0 + 6 + i * 12);
      ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(19,24,32,' + (0.66 * alfa).toFixed(3) + ')';
      ctx.fillText(verdier[i], x0 + TB, y0 + 6 + i * 12);
    }
    ctx.textAlign = 'left';
  }

  var avlest = [null, null, null, null], sondeTekst = null, fallTekst = '';
  function tegnPunkter(t, ny) {
    PUNKTER.forEach(function (p, i) {
      var x = Math.round(p[0] * W) + 0.5, y = Math.round(p[1] > 1 ? p[1] : p[1] * H) + 0.5;
      if (!fri(x, y)) return;
      var f = ((t * 0.16 + p[2]) % 6.283) / 6.283;      // 0–1, én runde på rundt 40 sekunder
      les(x, y, t);
      if (ny || !avlest[i]) avlest[i] = tekster();
      kryss(x, y, 1);
      ctx.fillStyle = 'rgba(13,148,136,.95)';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      var dm = Math.sqrt((x - mus.x) * (x - mus.x) + (y - mus.y) * (y - mus.y));        // sonden får plassen når den er nær
      tabell(x, y, avlest[i], 1 - mus.styrke * Math.max(0, Math.min(1, (170 - dm) / 60)), 16);
      if (f < 0.22 && !rolig) {
        var g = f / 0.22;
        ctx.strokeStyle = 'rgba(13,148,136,' + (0.5 * (1 - g)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, 4 + 26 * g * (2 - g), 0, 6.2832); ctx.stroke();
      }
    });
  }

  // Sonden under pekeren: ring, kryss, de tre tallene og fallinjen fra der pekeren står.
  function tegnSonde(t, ny) {
    var a = mus.styrke, x = mus.x, y = mus.y, i, px, py, lengde;
    if (a < 0.04 || !fri(x, y) || x < W * 0.2) return;
    ctx.strokeStyle = 'rgba(13,148,136,' + (0.55 * a).toFixed(3) + ')'; ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(x, y); px = x; py = y;
    for (i = 0; i < 80; i++) {                             // fallinjen: bratteste vei ned, 5 piksler per steg
      gradient(px, py); lengde = Math.sqrt(GX * GX + GY * GY);
      if (lengde * E < 0.05) break;
      gradient(px - 2.5 * GX / lengde, py - 2.5 * GY / lengde); lengde = Math.sqrt(GX * GX + GY * GY);
      if (lengde * E < 0.05) break;
      px -= 5 * GX / lengde; py -= 5 * GY / lengde;
      if (px < 0 || px > W || py < 0 || py > H || !fri(px, py)) break;
      ctx.lineTo(px, py);
    }
    ctx.stroke(); ctx.setLineDash([]);
    les(x, y, t);
    if (ny || !sondeTekst) {
      sondeTekst = tekster();
      fallTekst = i > 3 ? '\u0394z ' + tall(hoyde(px, py, t) - M.z, 3) : '';   // fallet langs veien, fra pekeren til enden
    }
    if (i > 3) {
      ctx.beginPath(); ctx.arc(px, py, 2.5, 0, 6.2832); ctx.stroke();
      if (fallTekst && friBoks(px + 8, py - 8, px + 70, py + 6)) {
        ctx.font = '9.5px ' + SKRIFT; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = 'rgba(13,148,136,' + (0.85 * a).toFixed(3) + ')';
        ctx.fillText(fallTekst, px + 9, py + 3);
      }
    }
    ctx.strokeStyle = 'rgba(19,24,32,' + (0.34 * a).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y, 18, 0, 6.2832); ctx.stroke();
    kryss(x, y, a);
    tabell(x, y, sondeTekst, a, 27);
  }

  // Tegnforklaringen øverst til høyre: hva linjene, sporene og kryssene er, skrevet som det de regner.
  function tegnForklaring() {
    var x = kant - 124, y = 30, w;
    if (W < 1100 || !friBoks(x - 4, y - 12, kant, y + 48)) return;
    ctx.lineWidth = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '9.5px ' + SKRIFT; ctx.fillStyle = 'rgba(19,24,32,.46)';
    ctx.strokeStyle = 'rgba(19,24,32,.34)';
    ctx.beginPath(); ctx.moveTo(x, y - 3.5); ctx.lineTo(x + 18, y - 3.5); ctx.stroke();
    ctx.fillText('z = c', x + 28, y);
    y += 14;
    ctx.strokeStyle = 'rgba(13,148,136,.25)'; ctx.beginPath(); ctx.moveTo(x, y - 3.5); ctx.lineTo(x + 9, y - 3.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(13,148,136,.6)'; ctx.beginPath(); ctx.moveTo(x + 9, y - 3.5); ctx.lineTo(x + 17, y - 3.5); ctx.stroke();
    ctx.fillStyle = 'rgba(13,148,136,.8)'; ctx.fillRect(x + 16.5, y - 4.4, 1.8, 1.8);
    ctx.fillStyle = 'rgba(19,24,32,.46)';
    ctx.fillText('dx/dt = \u2212\u03BC\u2207z', x + 28, y);
    y += 14;
    ctx.strokeStyle = 'rgba(13,148,136,.7)'; ctx.beginPath(); ctx.moveTo(x + 3, y - 3.5); ctx.lineTo(x + 15, y - 3.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(19,24,32,.4)'; ctx.beginPath(); ctx.moveTo(x + 9, y - 7.5); ctx.lineTo(x + 9, y + 0.5); ctx.stroke();
    ctx.fillText('\u03BB', x + 28, y); w = ctx.measureText('\u03BB').width;
    ctx.font = '7px ' + SKRIFT; ctx.fillText('1,2', x + 28 + w + 0.5, y + 2.5); w += ctx.measureText('1,2').width + 5;
    ctx.font = '9.5px ' + SKRIFT; ctx.fillText('(\u2207\u2207z)', x + 28 + w, y);
    y += 14;                                                // rutenettet og tidssteget feltet faktisk regnes på
    ctx.strokeStyle = 'rgba(19,24,32,.3)'; ctx.strokeRect(x + 4.5, y - 8.5, 5, 5); ctx.strokeRect(x + 9.5, y - 8.5, 5, 5);
    ctx.strokeRect(x + 4.5, y - 3.5, 5, 5); ctx.strokeRect(x + 9.5, y - 3.5, 5, 5);
    ctx.fillStyle = 'rgba(19,24,32,.36)';
    ctx.fillText(kol + '\u00D7' + rad + '  \u0394t ' + Math.round(dtSnitt * 1000) + ' ms', x + 28, y);
  }

  var tid = 14, forrige = 0, synlig = true, ramme = 0, bilder = 0, dtSnitt = 0.033;

  function maal() {
    var r = vert.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    lerret.width = Math.round(W * dpr); lerret.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    steg = W < 700 ? 16 : 20; E = W < 700 ? 300 : 460; PUNKTER = W < 900 ? SMAL : BRED;
    kol = Math.ceil(W / steg) + 1; rad = Math.ceil(H / steg) + 1;
    felt = new Float32Array(kol * rad); gx = new Float32Array(kol * rad); gy = new Float32Array(kol * rad);
    maalTekst();
    saaKorn();
    if (rolig) { loft = 0; fyllFelt(tid); for (var i = 0; i < 60; i++) flyttKorn(0.05); }   // stillbildet får ferdige spor
  }

  function tegn(t) {
    var ny = bilder % 6 === 0;                             // tallene byttes fem ganger i sekundet, ikke tretti
    loft = mus.styrke * 0.5;
    komma = /^(no|nb|nn|sv|da|fi|de)/i.test(document.documentElement.lang || '');
    fyllFelt(t);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var k = -ANTALL; k <= ANTALL; k++) {
      if (k === 2) { ctx.strokeStyle = 'rgba(13,148,136,.62)'; ctx.lineWidth = 1.25; }
      else if (k % 4 === 0) { ctx.strokeStyle = 'rgba(19,24,32,.20)'; ctx.lineWidth = 1; }
      else { ctx.strokeStyle = 'rgba(19,24,32,.095)'; ctx.lineWidth = 1; }
      kurve(k * NIVAA + 0.013);
    }
    tegnKorn();
    tegnPunkter(t, ny);
    tegnSonde(t, ny);
    tegnForklaring();
  }

  function steget(naa) {
    ramme = 0;
    if (!synlig || document.hidden) return;
    ramme = requestAnimationFrame(steget);
    if (naa - forrige < 32) return;                        // rundt 30 bilder i sekundet er nok
    var dt = forrige ? Math.min(0.1, (naa - forrige) / 1000) : 0.033;
    forrige = naa;
    tid += dt; dtSnitt += (dt - dtSnitt) * 0.05;
    mus.x += (mus.mx - mus.x) * 0.08; mus.y += (mus.my - mus.y) * 0.08;
    mus.styrke += (mus.paa - mus.styrke) * 0.05;
    if (++bilder % 90 === 0) maalTekst();                  // språkbytte flytter teksten uten å endre høyden
    flyttKorn(dt);                                         // bruker gradienten fra forrige bilde
    tegn(tid);
  }
  function start() { if (!ramme && !rolig) { forrige = 0; ramme = requestAnimationFrame(steget); } }

  maal();
  tegn(tid);
  lerret.classList.add('klar');
  // Toppen endrer høyde når skriften lastes, språket byttes eller vinduet endres. Da måles lerretet på nytt.
  var vent;
  function maalPaaNytt() {
    clearTimeout(vent);
    vent = setTimeout(function () {
      var r = vert.getBoundingClientRect();
      if (Math.round(r.width) === W && Math.round(r.height) === H) return;
      maal(); tegn(tid);
    }, 120);
  }
  window.addEventListener('resize', maalPaaNytt);
  if ('ResizeObserver' in window) new ResizeObserver(maalPaaNytt).observe(vert);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { maalTekst(); tegn(tid); });
  window.addEventListener('load', function () { setTimeout(function () { maalTekst(); tegn(tid); }, 400); });
  if (rolig) return;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (inn) { synlig = inn[0].isIntersecting; if (synlig) start(); }).observe(vert);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  start();
})();
