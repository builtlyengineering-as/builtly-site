/* www.builtly.ai: regnearket ved siden av «Slik jobber vi» på forsiden. Kilde: tools/nettsted/regneark.js.
   Fire beregninger fra fagene, regnet på nytt for hvert bilde. Ingenting er tegnet på forhånd:
     1. RIB        Kontinuerlig bjelke over tre opplegg med vandrende punktlast: opplagerkrefter,
                   støttemoment, momentdiagram og nedbøyning (forskyvningen i midtopplegget settes til null).
     2. RIB        Fagverk løst med stivhetsmetoden, K u = f: forskyvninger, stavkrefter og deformert form.
     3. RIB · RIG  Lastnedføring gjennom fire dekker til stripefundamentene, og tilleggsspenningen i grunnen
                   under dem (stripelast på elastisk halvrom, summert for alle fundamentene).
     4. RIG        Skråningsstabilitet med Bishops forenklede metode. Den kritiske glidesirkelen gjennom foten
                   søkes fram, og sikkerhetsfaktoren F følger helningen og poretrykket.
   Tallene er eksempler, ikke prosjektdata og ikke krav fra noe regelverk. Lastene g og q, friksjonsvinkelen
   og de andre inngangsverdiene står på lerretet der de brukes. Beregningene er testet mot håndregning:
     node tools/nettsted/test_regneark.mjs
   På lerretet står bare symboler, tall og fagkodene, ingen ord. Desimaltegnet følger språket på siden.
   Står stille ved redusert bevegelse, og hviler når arket er ute av syne eller fanen er skjult. */
(function () {
  'use strict';

  // ── 1. Kontinuerlig bjelke: to like felt (L = 1) over tre opplegg, punktlast P = 1, EI = 1 ─────────────
  // Nedbøyningen i x av en enhetslast i a på en fritt opplagt bjelke med spenn 2.
  function frittOpplagt(x, a) {
    if (x > a) { x = 2 - x; a = 2 - a; }
    var b = 2 - a;
    return b * x * (4 - b * b - x * x) / 12;
  }
  // Lasten står i avstanden x fra venstre opplegg (0 < x < 2). Midtopplegget tar akkurat så mye at det står stille.
  function bjelke(x) {
    var RB = frittOpplagt(1, x) / frittOpplagt(1, 1);
    var RA = (2 - x) / 2 - RB / 2, RC = x / 2 - RB / 2;
    return { a: x, RA: RA, RB: RB, RC: RC, MB: RA - Math.max(0, 1 - x) };
  }
  function bjelkeM(b, x) { return b.RA * x - Math.max(0, x - b.a) + b.RB * Math.max(0, x - 1); }      // positivt: strekk i underkant
  function bjelkeW(b, x) { return frittOpplagt(x, b.a) - b.RB * frittOpplagt(x, 1); }                 // positivt: nedover

  // ── 2. Fagverk: fire felt på 1, høyde 1, EA = 1 i alle staver. Fast opplegg i knute 0, glidelager i 4 ──
  var KNUTER = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [1, 1], [2, 1], [3, 1]];
  var STAVER = [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [0, 5], [7, 4], [1, 5], [2, 6], [3, 7], [5, 2], [2, 7]];
  var FRIE = [2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];      // frihetsgradene 0, 1 og 9 er holdt
  // Lasten P = 1 står i x på undergurten (0–4) og fordeles til nærmeste knuter etter vektstangregelen.
  function fagverk(x) {
    var n = 16, m = FRIE.length, K = [], f = [], u = [], N = [], A = [], i, j, k, s, a, b, dx, dy, L, g, d, p, t, st;
    for (i = 0; i < n; i++) { K[i] = []; f[i] = 0; u[i] = 0; for (j = 0; j < n; j++) K[i][j] = 0; }
    for (s = 0; s < STAVER.length; s++) {
      a = STAVER[s][0]; b = STAVER[s][1];
      dx = KNUTER[b][0] - KNUTER[a][0]; dy = KNUTER[b][1] - KNUTER[a][1]; L = Math.sqrt(dx * dx + dy * dy);
      g = [-dx / L, -dy / L, dx / L, dy / L]; d = [2 * a, 2 * a + 1, 2 * b, 2 * b + 1];
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) K[d[i]][d[j]] += g[i] * g[j] / L;
    }
    k = Math.min(3, Math.max(0, Math.floor(x))); t = x - k;
    f[2 * k + 1] -= 1 - t; f[2 * k + 3] -= t;
    for (i = 0; i < m; i++) { A[i] = []; for (j = 0; j < m; j++) A[i][j] = K[FRIE[i]][FRIE[j]]; A[i][m] = f[FRIE[i]]; }
    for (i = 0; i < m; i++) {                                 // Gauss-eliminasjon med delvis pivotering
      p = i;
      for (j = i + 1; j < m; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
      st = A[i]; A[i] = A[p]; A[p] = st;
      for (j = i + 1; j < m; j++) { t = A[j][i] / A[i][i]; if (t !== 0) for (k = i; k <= m; k++) A[j][k] -= t * A[i][k]; }
    }
    for (i = m - 1; i >= 0; i--) { t = A[i][m]; for (j = i + 1; j < m; j++) t -= A[i][j] * u[FRIE[j]]; u[FRIE[i]] = t / A[i][i]; }
    var storst = 0, ned = 0;
    for (s = 0; s < STAVER.length; s++) {
      a = STAVER[s][0]; b = STAVER[s][1];
      dx = KNUTER[b][0] - KNUTER[a][0]; dy = KNUTER[b][1] - KNUTER[a][1]; L = Math.sqrt(dx * dx + dy * dy);
      N[s] = ((u[2 * b] - u[2 * a]) * dx + (u[2 * b + 1] - u[2 * a + 1]) * dy) / (L * L);        // strekk er positivt
      if (Math.abs(N[s]) > Math.abs(storst)) storst = N[s];
    }
    for (i = 0; i < 8; i++) if (-u[2 * i + 1] > ned) ned = -u[2 * i + 1];
    return { u: u, N: N, storst: storst, ned: ned };
  }

  // ── 3. Lastnedføring: fire bærevegger med senteravstand l, dekkene spenner fritt mellom dem. Per meter vegg ──
  // andel[e][f] er hvor stor del av nyttelasten q som står i felt f på dekke e (0 er taket).
  // Svaret N[v][e] er kraften i vegg v under dekke e, i kN/m når g og q er i kN/m² og l i m.
  function lastned(g, q, l, andel) {
    var N = [[], [], [], []], sum = [0, 0, 0, 0], e, f, w;
    for (e = 0; e < andel.length; e++) {
      for (f = 0; f < 3; f++) { w = (g + q * andel[e][f]) * l / 2; sum[f] += w; sum[f + 1] += w; }
      for (f = 0; f < 4; f++) N[f][e] = sum[f];
    }
    return N;
  }
  // Vertikal tilleggsspenning i (x, z) under en stripelast s0 med bredde B og midten i x0, på elastisk halvrom:
  // σz = s0/π · (α + sin α · cos(α + 2δ)), her skrevet med vinklene fra loddlinjen til de to kantene.
  function spenning(x, z, x0, B, s0) {
    var dv = x - x0 + B / 2, dh = x - x0 - B / 2;
    var led = Math.atan2(dv, z) - Math.atan2(dh, z);
    if (z > 0) led += dv * z / (dv * dv + z * z) - dh * z / (dh * dh + z * z);
    return s0 / Math.PI * led;
  }

  // ── 4. Skråningsstabilitet: høyde H = 1, tyngdetetthet γ = 1, foten i origo, helning tanB ─────────────
  function bakke(x, tanB) { return x <= 0 ? 0 : Math.min(1, x * tanB); }
  var LH = [], LS = [], LC = [];
  // Bishops forenklede metode for sirkelen gjennom foten med sentrum (xc, yc). c er c′/γH og ru poretrykksforholdet.
  // F = Σ[(c′b + (W − ub)·tan φ′)/mα] / ΣW·sin α, med mα = cos α + sin α·tan φ′/F. F står på begge sider og itereres.
  // Svaret er null når sirkelen ikke er en glideflate: sentrum for lavt, utgang i selve skråningen eller bue over terrenget.
  function bishop(xc, yc, tanB, tanPhi, c, ru, n) {
    if (yc < 1.02) return null;
    var R2 = xc * xc + yc * yc, R = Math.sqrt(R2), d = R2 - (yc - 1) * (yc - 1);
    if (d <= 0) return null;
    var xe = xc + Math.sqrt(d), L = 1 / tanB;
    if (xe < L + 0.03 || xe > L + 3) return null;
    var b = xe / n, i, x, s, co, h, driv = 0, F = 1.5, k, sum, m;
    for (i = 0; i < n; i++) {
      x = (i + 0.5) * b; s = (x - xc) / R; co = Math.sqrt(Math.max(0, 1 - s * s));
      h = bakke(x, tanB) - (yc - R * co);
      if (h < -1e-3 || co < 0.05) return null;
      LH[i] = h < 0 ? 0 : h; LS[i] = s; LC[i] = co; driv += LH[i] * b * s;
    }
    if (driv < 1e-6) return null;
    for (k = 0; k < 10; k++) {
      sum = 0;
      for (i = 0; i < n; i++) {
        m = LC[i] + LS[i] * tanPhi / F;
        if (m < 0.2) return null;
        sum += (c * b + LH[i] * b * (1 - ru) * tanPhi) / m;
      }
      F = sum / driv;
    }
    return F;
  }
  // Den kritiske sirkelen: grovt rutenett over sentrene, så kompassøk med halvering av steget.
  // Med et startpunkt (forrige bildes sirkel) hoppes rutenettet over når startpunktet fortsatt er gyldig.
  function kritisk(tanB, tanPhi, c, ru, n, start) {
    var beste = null, L = 1 / tanB, i, j, steg, runder = 0;
    function prov(x, y) {
      var F = bishop(x, y, tanB, tanPhi, c, ru, n);
      if (F !== null && (!beste || F < beste.F - 1e-9)) { beste = { xc: x, yc: y, F: F }; return true; }
      return false;
    }
    if (start) prov(start.xc, start.yc);
    if (!beste) for (i = 0; i <= 32; i++) for (j = 0; j <= 32; j++) prov(-2 - L + (2.6 + 2 * L) * i / 32, 1.03 + 5 * j / 32);
    if (!beste) return null;
    for (steg = start ? 0.05 : 0.12; steg > 0.0015 && runder < 400; runder++) {
      if (!(prov(beste.xc + steg, beste.yc) || prov(beste.xc - steg, beste.yc) || prov(beste.xc, beste.yc + steg) || prov(beste.xc, beste.yc - steg) ||
            prov(beste.xc + steg, beste.yc + steg) || prov(beste.xc - steg, beste.yc - steg) || prov(beste.xc + steg, beste.yc - steg) || prov(beste.xc - steg, beste.yc + steg))) steg *= 0.5;
    }
    beste.R = Math.sqrt(beste.xc * beste.xc + beste.yc * beste.yc);
    beste.xe = beste.xc + Math.sqrt(beste.R * beste.R - (beste.yc - 1) * (beste.yc - 1));
    return beste;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { frittOpplagt: frittOpplagt, bjelke: bjelke, bjelkeM: bjelkeM, bjelkeW: bjelkeW, KNUTER: KNUTER, STAVER: STAVER, fagverk: fagverk,
      lastned: lastned, spenning: spenning, bakke: bakke, bishop: bishop, kritisk: kritisk };
    return;
  }

  // ═════════════════════════════════════ Tegningen ═════════════════════════════════════════════════════
  var lerret = document.querySelector('[data-regneark]');
  if (!lerret || !lerret.getContext) return;
  var ctx = lerret.getContext('2d');
  var rolig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SKRIFT = (getComputedStyle(document.documentElement).getPropertyValue('--font-mono') || '').trim() || 'Menlo, Consolas, monospace';
  var W = 0, H = 0, PT = 9.5, celler = [], komma = false;

  // Inngangsverdiene. Eksempler valgt så tallene blir til å kjenne igjen, ikke hentet fra et prosjekt.
  var G = 6.0, Q = 3.0, SPENN = 6.0, FUND = 1.5;         // kN/m², kN/m², m mellom veggene, m fundamentbredde
  var NIVAA = [25, 50, 100];                             // kPa, kurvene for tilleggsspenningen
  var PHI = 32, TANPHI = Math.tan(PHI * Math.PI / 180), KOH = 0.06, LAMELLER = 16;      // φ′, c′/γH

  function blekk(a) { return 'rgba(19,24,32,' + a.toFixed(3) + ')'; }
  function turkis(a) { return 'rgba(13,148,136,' + a.toFixed(3) + ')'; }
  function rav(a) { return 'rgba(166,104,6,' + a.toFixed(3) + ')'; }
  function bl(a, b, t) { return a + t * (b - a); }
  function tall(v, d) {
    var s = Math.abs(v).toFixed(d);
    if (komma) s = s.replace('.', ',');
    return (v < 0 && +Math.abs(v).toFixed(d) !== 0 ? '\u2212' : '') + s;
  }

  // Tekst med senket indeks: «M_{B}» skriver B lavere og mindre.
  var INDEKS = /_\{([^}]*)\}/;
  function bredde(s) {
    var d = s.split(INDEKS), w = 0, i;
    for (i = 0; i < d.length; i++) { ctx.font = (i % 2 ? PT * 0.74 : PT) + 'px ' + SKRIFT; w += ctx.measureText(d[i]).width + (i % 2 ? 1 : 0); }
    return w;
  }
  function skriv(x, y, s, farge, hoyre) {
    var d = s.split(INDEKS), i;
    if (hoyre) x -= bredde(s);
    ctx.fillStyle = farge; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    for (i = 0; i < d.length; i++) {
      ctx.font = (i % 2 ? PT * 0.74 : PT) + 'px ' + SKRIFT;
      ctx.fillText(d[i], x, y + (i % 2 ? 2.4 : 0));
      x += ctx.measureText(d[i]).width + (i % 2 ? 1 : 0);
    }
  }
  // Den lengste av variantene som får plass på bredden.
  function passer(varianter, w) {
    for (var i = 0; i < varianter.length; i++) if (bredde(varianter[i]) <= w) return varianter[i];
    return varianter[varianter.length - 1];
  }
  function pil(x, y0, y1, farge) {                         // loddrett pil fra y0 til y1
    var r = y1 > y0 ? 1 : -1;
    ctx.strokeStyle = farge; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.moveTo(x - 3, y1 - 4.5 * r); ctx.lineTo(x, y1); ctx.lineTo(x + 3, y1 - 4.5 * r); ctx.stroke();
  }
  function opplegg(x, y, rull) {
    ctx.strokeStyle = blekk(0.5); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4.5, y + 7); ctx.lineTo(x + 4.5, y + 7); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 7, y + (rull ? 9.5 : 7)); ctx.lineTo(x + 7, y + (rull ? 9.5 : 7)); ctx.stroke();
  }
  // Rammen rundt hver beregning: fagkoden og svaret øverst, formelen og tallene den er regnet med nederst.
  function hode(c, kode, svar) {
    skriv(c.x, c.y + 9, kode, turkis(0.95));
    skriv(c.x + c.w, c.y + 9, svar, blekk(0.78), true);
    ctx.strokeStyle = blekk(0.16); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(c.x, c.y + 15.5); ctx.lineTo(c.x + c.w, c.y + 15.5); ctx.stroke();
  }
  function fot(c, formel, verdier) {
    skriv(c.x, c.y + c.h - 17.5, formel, blekk(0.52));
    skriv(c.x, c.y + c.h - 4.5, verdier, blekk(0.4));
  }

  // Tilstanden: tiden, pekeren og det som ble regnet sist.
  var tid = 9, bilder = 0, forrige = 0, ramme = 0, synlig = true;
  var mus = { u: 0.5, v: 0.5, mu: 0.5, mv: 0.5, paa: 0, styrke: 0 };
  var T = { b: null, f: null, n: null, andel: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], sirkel: null, beta: 0.5, ru: 0, xl: 2, xb: 0.5 };
  var tekst = [null, null, null, null];
  var WMAKS = 0, DMAKS = 0, NMAKS = 0;                    // største nedbøyning og stavkraft over alle laststillinger, til målestokken
  (function () {
    var a, x, w;
    for (a = 0.05; a < 1.01; a += 0.05) for (x = 0.05; x < 2; x += 0.05) { w = Math.abs(bjelkeW(bjelke(a), x)); if (w > WMAKS) WMAKS = w; }
    for (x = 0.1; x < 4; x += 0.1) { w = fagverk(x); if (w.ned > DMAKS) DMAKS = w.ned; if (Math.abs(w.storst) > NMAKS) NMAKS = Math.abs(w.storst); }
  })();

  function regn(t) {
    var s = mus.styrke;
    var u = bl(0.5 + 0.5 * Math.sin(t * 0.31), mus.u, s), u2 = bl(0.5 + 0.5 * Math.sin(t * 0.23 + 1.7), mus.u, s), v = bl(0.5 + 0.5 * Math.sin(t * 0.17 + 0.6), 1 - mus.v, s);
    var e, f, tanB, ny;
    T.xb = 0.08 + 1.84 * u; T.b = bjelke(T.xb);
    T.xl = 0.2 + 3.6 * u2; T.f = fagverk(T.xl);
    for (e = 0; e < 4; e++) for (f = 0; f < 3; f++) T.andel[e][f] = bl(0.5 + 0.5 * Math.sin(t * 0.42 + e * 1.3 + f * 2.1), v, s * 0.8);
    T.n = lastned(G, Q, SPENN, T.andel);
    T.beta = (24 + 14 * u2) * Math.PI / 180; T.ru = 0.3 * v;
    tanB = Math.tan(T.beta);
    ny = kritisk(tanB, TANPHI, KOH, T.ru, LAMELLER, T.sirkel);
    if (bilder % 45 === 0 || !ny) {                         // av og til fra bunnen av, så søket ikke blir stående i en sidegrop
      f = kritisk(tanB, TANPHI, KOH, T.ru, LAMELLER, null);
      if (f && (!ny || f.F < ny.F - 0.002)) ny = f;
    }
    T.sirkel = ny;
  }

  // 1. Bjelken: nedbøyd form øverst, momentdiagrammet under.
  function tegnBjelke(c, ny) {
    var b = T.b, x0 = c.x + 7, Lp = (c.w - 14) / 2, top = c.y + 22, bunn = c.y + c.h - 34;
    var yb = top + 21, ms = (bunn - yb - 17) / 0.304, ym = yb + 15 + 0.0963 * ms, ds = 8 / WMAKS, i, x, pa = x0 + b.a * Lp, yd;
    var ma = bjelkeM(b, b.a);
    if (ny || !tekst[0]) tekst[0] = ['M_{B} ' + tall(b.MB, 3) + ' PL', 'M_{a} ' + tall(ma, 3) + ' PL \u00B7 R_{B} ' + tall(b.RB, 2) + ' P', tall(b.MB, 3)];
    hode(c, 'RIB', tekst[0][0]);
    ctx.strokeStyle = blekk(0.18); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x0 + 2 * Lp, ym); ctx.moveTo(x0, yb); ctx.lineTo(x0 + 2 * Lp, yb); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, ym);                    // momentet er stykkevis lineært: knekk under lasten og i B
    if (b.a < 1) { ctx.lineTo(pa, ym + ma * ms); ctx.lineTo(x0 + Lp, ym + b.MB * ms); }
    else { ctx.lineTo(x0 + Lp, ym + b.MB * ms); ctx.lineTo(pa, ym + ma * ms); }
    ctx.lineTo(x0 + 2 * Lp, ym);
    ctx.fillStyle = turkis(0.10); ctx.fill(); ctx.strokeStyle = turkis(0.7); ctx.stroke();
    ctx.strokeStyle = blekk(0.2); ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(pa, ym); ctx.lineTo(pa, ym + ma * ms); ctx.stroke(); ctx.setLineDash([]);
    opplegg(x0, yb + 1, false); opplegg(x0 + Lp, yb + 1, true); opplegg(x0 + 2 * Lp, yb + 1, true);
    ctx.strokeStyle = turkis(0.9); ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (i = 0; i <= 48; i++) { x = i / 24; if (i) ctx.lineTo(x0 + x * Lp, yb + bjelkeW(b, x) * ds); else ctx.moveTo(x0, yb); }
    ctx.stroke();
    yd = yb + bjelkeW(b, b.a) * ds;
    pil(pa, yd - 18, yd - 2.5, rav(0.95));
    skriv(pa + 5, yd - 11, 'P', rav(0.95));
    fot(c, passer(['M_{B} = \u2212Pab(L + a)/4L\u00B2 \u00B7 EI\u00B7w\u2033 = \u2212M', 'M_{B} = \u2212Pab(L + a)/4L\u00B2'], c.w), tekst[0][1]);
  }

  // 2. Fagverket: udeformert i bakgrunnen, deformert med strekk i turkis og trykk i blekk. Tykkelsen følger kraften.
  function tegnFagverk(c, ny) {
    var r = T.f, top = c.y + 22, bunn = c.y + c.h - 34, s = Math.min((c.w - 20) / 4, bunn - top - 30);
    var xo = c.x + (c.w - 4 * s) / 2, yo = top + (bunn - top - s - 22) / 2 + s + 2, ds = 6.5 / DMAKS / s, i, a, b, n, k, t, px, py;
    function X(i, d) { return xo + (KNUTER[i][0] + (d ? r.u[2 * i] * ds : 0)) * s; }
    function Y(i, d) { return yo - (KNUTER[i][1] + (d ? r.u[2 * i + 1] * ds : 0)) * s; }
    if (ny || !tekst[1]) tekst[1] = ['N ' + tall(r.storst, 2) + ' P', '\u03B4 ' + tall(r.ned / 4, 2) + ' PL/EA \u00B7 16 \u00D7 16'];
    hode(c, 'RIB', tekst[1][0]);
    ctx.strokeStyle = blekk(0.10); ctx.lineWidth = 1; ctx.beginPath();
    for (i = 0; i < STAVER.length; i++) { a = STAVER[i][0]; b = STAVER[i][1]; ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); }
    ctx.stroke();
    for (i = 0; i < STAVER.length; i++) {
      a = STAVER[i][0]; b = STAVER[i][1]; n = r.N[i]; k = Math.min(1, Math.abs(n) / NMAKS);
      ctx.strokeStyle = k < 0.004 ? blekk(0.2) : (n > 0 ? turkis(0.4 + 0.5 * k) : blekk(0.32 + 0.45 * k));
      ctx.lineWidth = 0.9 + 1.7 * k;
      ctx.beginPath(); ctx.moveTo(X(a, 1), Y(a, 1)); ctx.lineTo(X(b, 1), Y(b, 1)); ctx.stroke();
    }
    ctx.fillStyle = blekk(0.6);
    for (i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(X(i, 1), Y(i, 1), 1.5, 0, 6.2832); ctx.fill(); }
    opplegg(X(0, 1), Y(0, 1) + 1.5, false); opplegg(X(4, 1), Y(4, 1) + 1.5, true);
    k = Math.min(3, Math.floor(T.xl)); t = T.xl - k;
    px = bl(X(k, 1), X(k + 1, 1), t); py = bl(Y(k, 1), Y(k + 1, 1), t);
    pil(px, py + 3, py + 18, rav(0.95));
    skriv(px + 5, py + 15, 'P', rav(0.95));
    fot(c, passer(['K u = f \u00B7 N = EA/l \u00B7 (e \u00B7 \u0394u)', 'K u = f'], c.w), passer([tekst[1][1], tekst[1][1].split(' \u00B7 ')[0]], c.w));
  }

  // Én kurve med marching squares i et lite rutenett (kolonner × rader, ruter på d piksler fra x0, y0).
  function isokurve(felt, kol, rad, x0, y0, d, L) {
    var i, j, n, a, b, cc, e, x, y, t1, t2, t3, t4;
    ctx.beginPath();
    for (j = 0; j < rad - 1; j++) {
      for (i = 0; i < kol - 1; i++) {
        n = j * kol + i; a = felt[n]; b = felt[n + 1]; cc = felt[n + kol + 1]; e = felt[n + kol];
        n = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (cc > L ? 2 : 0) | (e > L ? 1 : 0);
        if (n === 0 || n === 15) continue;
        x = x0 + i * d; y = y0 + j * d;
        t1 = x + d * (L - a) / (b - a); t2 = y + d * (L - b) / (cc - b); t3 = x + d * (L - e) / (cc - e); t4 = y + d * (L - a) / (e - a);
        switch (n) {
          case 1: case 14: ctx.moveTo(x, t4); ctx.lineTo(t3, y + d); break;
          case 2: case 13: ctx.moveTo(t3, y + d); ctx.lineTo(x + d, t2); break;
          case 3: case 12: ctx.moveTo(x, t4); ctx.lineTo(x + d, t2); break;
          case 4: case 11: ctx.moveTo(t1, y); ctx.lineTo(x + d, t2); break;
          case 6: case 9: ctx.moveTo(t1, y); ctx.lineTo(t3, y + d); break;
          case 7: case 8: ctx.moveTo(x, t4); ctx.lineTo(t1, y); break;
          case 5: ctx.moveTo(x, t4); ctx.lineTo(t1, y); ctx.moveTo(t3, y + d); ctx.lineTo(x + d, t2); break;
          case 10: ctx.moveTo(x, t4); ctx.lineTo(t3, y + d); ctx.moveTo(t1, y); ctx.lineTo(x + d, t2); break;
        }
      }
    }
    ctx.stroke();
  }

  // 3. Lastnedføringen: nyttelasten flytter seg mellom feltene, veggene blir tykkere nedover, og under
  //    fundamentene står kurvene for tilleggsspenningen i grunnen.
  var jord = null;
  function tegnLast(c, ny) {
    var N = T.n, top = c.y + 22, bunn = c.y + c.h - 34, hh = bunn - top, pad = Math.max(10, c.w * 0.06);
    var felt = (c.w - 2 * pad) / 3, pxm = felt / SPENN, yG = Math.round(top + hh * 0.56) + 0.5, eh = (yG - top - 8) / 4, bp = FUND * pxm;
    var e, f, k, x, y, i, j, a, v, kol, rad, d = c.w < 200 ? 2 : 3, storst = 0, nref = (G + Q) * SPENN * 4, s0 = [], z0 = yG + 2;
    for (k = 0; k < 4; k++) { s0[k] = N[k][3] / FUND; if (N[k][3] > storst) storst = N[k][3]; }
    if (ny || !tekst[2]) tekst[2] = ['N ' + tall(storst, 0) + ' kN/m', 'g ' + tall(G, 1) + ' \u00B7 q ' + tall(Q, 1) + ' kN/m\u00B2 \u00B7 \u03C3_{0} ' + tall(storst / FUND, 0) + ' kPa'];
    hode(c, 'RIB \u00B7 RIG', tekst[2][0]);
    for (e = 0; e < 4; e++) {                                // nyttelasten på hvert dekke
      y = top + 8 + e * eh;
      for (f = 0; f < 3; f++) {
        a = T.andel[e][f]; v = 0.6 + (eh * 0.42) * a;
        ctx.fillStyle = rav(0.12 + 0.26 * a);
        ctx.fillRect(c.x + pad + f * felt + 2.5, y - 0.5 - v, felt - 5, v);
      }
    }
    ctx.strokeStyle = blekk(0.45); ctx.lineWidth = 1; ctx.beginPath();
    for (e = 0; e < 4; e++) { y = Math.round(top + 8 + e * eh) + 0.5; ctx.moveTo(c.x + pad, y); ctx.lineTo(c.x + pad + 3 * felt, y); }
    ctx.stroke();
    ctx.lineCap = 'butt'; ctx.strokeStyle = blekk(0.62);
    for (k = 0; k < 4; k++) {                                // veggene: tykkelsen følger kraften, som vokser for hvert dekke
      x = c.x + pad + k * felt;
      for (e = 0; e < 4; e++) {
        ctx.lineWidth = 0.8 + 3.4 * N[k][e] / nref;
        ctx.beginPath(); ctx.moveTo(x, top + 8 + e * eh); ctx.lineTo(x, e < 3 ? top + 8 + (e + 1) * eh : yG); ctx.stroke();
      }
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = blekk(0.28); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(c.x, z0 - 0.5); ctx.lineTo(c.x + c.w, z0 - 0.5); ctx.stroke();
    ctx.fillStyle = blekk(0.8);
    for (k = 0; k < 4; k++) ctx.fillRect(c.x + pad + k * felt - bp / 2, yG - 1.5, bp, 3);
    // Spenningsfeltet under fundamentene, summert for alle fire, i et rutenett på to–tre piksler.
    kol = Math.ceil(c.w / d) + 1; rad = Math.ceil((bunn + 3 - z0) / d) + 1;
    if (!jord || jord.length !== kol * rad) jord = new Float32Array(kol * rad);
    for (j = 0; j < rad; j++) for (i = 0; i < kol; i++) {
      v = 0;
      for (k = 0; k < 4; k++) v += spenning((i * d - pad) / pxm, j * d / pxm, k * SPENN, FUND, s0[k]);
      jord[j * kol + i] = v;
    }
    ctx.save(); ctx.beginPath(); ctx.rect(c.x, z0, c.w, bunn + 3 - z0); ctx.clip();
    for (k = 0; k < NIVAA.length; k++) {
      ctx.strokeStyle = turkis(0.3 + 0.27 * k); ctx.lineWidth = 1;
      isokurve(jord, kol, rad, c.x, z0, d, NIVAA[k]);
    }
    ctx.restore();
    fot(c, passer(['\u03C3_{z} = \u03C3_{0}/\u03C0 \u00B7 (\u03B1 + sin \u03B1 cos(\u03B1 + 2\u03B4)) \u00B7 N = \u03A3(g + q)l', '\u03C3_{z} = \u03C3_{0}/\u03C0 \u00B7 (\u03B1 + sin \u03B1 cos(\u03B1 + 2\u03B4))', 'N = \u03A3(g + q)l \u00B7 \u03C3_{0} = N/B'], c.w),
      passer([tekst[2][1], tekst[2][1].split(' \u00B7 \u03C3')[0]], c.w));
  }

  // 4. Skråningen: lamellene, den kritiske sirkelen og tyngden av det som glir.
  function tegnSkraaning(c, ny) {
    var k = T.sirkel, tanB = Math.tan(T.beta), L = 1 / tanB, top = c.y + 22, bunn = c.y + c.h - 34, hh = bunn - top;
    var s = Math.min(c.w / 3.75, (hh - 8) / 1.36), ox = c.x + (c.w - 3.75 * s) / 2 + 0.42 * s, oy = top + (hh - 1.36 * s) / 2 + 1.0 * s + 6;
    var i, x, y, n = LAMELLER, b, sw = 0, swx = 0, h, ys, g;
    function X(x) { return ox + x * s; }
    function Y(y) { return oy - y * s; }
    function bue(x) { return k.yc - Math.sqrt(Math.max(0, k.R * k.R - (x - k.xc) * (x - k.xc))); }
    if (ny || !tekst[3]) tekst[3] = ['F ' + (k ? tall(k.F, 2) : '\u2013'), '\u03B2 ' + tall(T.beta * 180 / Math.PI, 0) + '\u00B0 \u00B7 \u03C6\u2032 ' + PHI + '\u00B0 \u00B7 r_{u} ' + tall(T.ru, 2) + ' \u00B7 c\u2032/\u03B3H ' + tall(KOH, 2)];
    hode(c, 'RIG', tekst[3][0]);
    ctx.save(); ctx.beginPath(); ctx.rect(c.x, c.y + 17, c.w, bunn + 4 - c.y - 17); ctx.clip();
    if (k) {
      b = k.xe / n;
      ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(L), Y(1)); ctx.lineTo(X(k.xe), Y(1));
      for (i = 39; i >= 1; i--) { x = k.xe * i / 40; ctx.lineTo(X(x), Y(bue(x))); }
      ctx.closePath(); ctx.fillStyle = turkis(0.09); ctx.fill();
      ctx.strokeStyle = blekk(0.14); ctx.lineWidth = 1; ctx.beginPath();
      for (i = 1; i < n; i++) { x = i * b; ctx.moveTo(X(x), Y(bue(x))); ctx.lineTo(X(x), Y(bakke(x, tanB))); }
      ctx.stroke();
      ctx.setLineDash([2, 4]); ctx.strokeStyle = blekk(0.24); ctx.beginPath();
      ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(k.xc), Y(k.yc)); ctx.lineTo(X(k.xe), Y(1)); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = turkis(0.9); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X(0), Y(0));
      for (i = 1; i <= 40; i++) { x = k.xe * i / 40; ctx.lineTo(X(x), Y(i === 40 ? 1 : bue(x))); }
      ctx.stroke();
      for (i = 0; i < n; i++) { x = (i + 0.5) * b; h = Math.max(0, bakke(x, tanB) - bue(x)); sw += h; swx += h * x; }
      if (sw > 0) {                                         // tyngden W angriper i tyngdepunktet til det som glir
        x = swx / sw; ys = bue(x); g = bakke(x, tanB); y = Y((ys + g) / 2);
        pil(X(x), y - 8, y + 8, rav(0.95));
        skriv(X(x) + 5, y + 2, 'W', rav(0.95));
      }
    }
    ctx.strokeStyle = blekk(0.6); ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(c.x - 2, Y(0)); ctx.lineTo(X(0), Y(0)); ctx.lineTo(X(L), Y(1)); ctx.lineTo(c.x + c.w + 2, Y(1)); ctx.stroke();
    ctx.strokeStyle = blekk(0.3); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(0) + 26, Y(0)); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(0), Y(0), 17, -T.beta, 0); ctx.stroke();
    skriv(X(0) + 21, Y(0) - 3 - 9 * Math.sin(T.beta * 0.5) + 6, '\u03B2', blekk(0.5));
    ctx.restore();
    fot(c, passer(['F = \u03A3[(c\u2032b + (W \u2212 ub) tan \u03C6\u2032)/m_{\u03B1}] / \u03A3W sin \u03B1', 'F = \u03A3[(c\u2032b + W\u2032tan \u03C6\u2032)/m_{\u03B1}] / \u03A3W sin \u03B1', 'F = \u03A3(\u03C4_{f} l) / \u03A3W sin \u03B1'], c.w),
      passer([tekst[3][1], tekst[3][1].split(' \u00B7 c')[0], tekst[3][1].split(' \u00B7 r')[0]], c.w));
  }

  function tegn() {
    var ny = bilder % 6 === 0;                             // tallene byttes fem ganger i sekundet, ikke tretti
    komma = /^(no|nb|nn|sv|da|fi|de)/i.test(document.documentElement.lang || '');
    regn(tid);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    tegnBjelke(celler[0], ny);
    tegnFagverk(celler[1], ny);
    tegnLast(celler[2], ny);
    tegnSkraaning(celler[3], ny);
  }

  function maal() {
    var r = lerret.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    lerret.width = Math.round(W * dpr); lerret.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var kol = W / H > 3 ? 4 : 2, rader = 4 / kol, mx = W < 420 ? 18 : 30, my = 24, i;
    var cw = (W - (kol - 1) * mx) / kol, ch = (H - (rader - 1) * my) / rader;
    celler = [];
    for (i = 0; i < 4; i++) celler.push({ x: Math.round((i % kol) * (cw + mx)), y: Math.round(Math.floor(i / kol) * (ch + my)), w: Math.floor(cw), h: Math.floor(ch) });
    PT = cw < 200 ? 9 : 9.5;
    tekst = [null, null, null, null];
  }

  // Pekeren flytter lasten: bortover i ruten den står i flytter lasten og helningen, oppover øker nyttelasten og poretrykket.
  lerret.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var r = lerret.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, i, c;
    for (i = 0; i < celler.length; i++) {
      c = celler[i];
      if (x >= c.x - 15 && x <= c.x + c.w + 15 && y >= c.y - 12 && y <= c.y + c.h + 12) {
        mus.mu = Math.max(0, Math.min(1, (x - c.x) / c.w)); mus.mv = Math.max(0, Math.min(1, (y - c.y) / c.h));
        if (!mus.paa) { mus.u = mus.mu; mus.v = mus.mv; }
        mus.paa = 1;
        return;
      }
    }
  });
  lerret.addEventListener('pointerleave', function () { mus.paa = 0; });

  function steget(naa) {
    ramme = 0;
    if (!synlig || document.hidden) return;
    ramme = requestAnimationFrame(steget);
    if (naa - forrige < 32) return;                        // rundt 30 bilder i sekundet er nok
    var dt = forrige ? Math.min(0.1, (naa - forrige) / 1000) : 0.033;
    forrige = naa;
    tid += dt; bilder++;
    mus.u += (mus.mu - mus.u) * 0.12; mus.v += (mus.mv - mus.v) * 0.12;
    mus.styrke += (mus.paa - mus.styrke) * 0.06;
    tegn();
  }
  function start() { if (!ramme && !rolig) { forrige = 0; ramme = requestAnimationFrame(steget); } }

  lerret.classList.add('klar');                            // lerretet tar først plass når skriptet faktisk kjører
  maal();
  tegn();
  var vent;
  function maalPaaNytt() {
    clearTimeout(vent);
    vent = setTimeout(function () {
      var r = lerret.getBoundingClientRect();
      if (Math.round(r.width) === W && Math.round(r.height) === H) return;
      maal(); tegn();
    }, 120);
  }
  window.addEventListener('resize', maalPaaNytt);
  if ('ResizeObserver' in window) new ResizeObserver(maalPaaNytt).observe(lerret);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { tekst = [null, null, null, null]; tegn(); });
  window.addEventListener('load', function () { setTimeout(function () { tekst = [null, null, null, null]; tegn(); }, 400); });
  if (rolig) return;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (inn) { synlig = inn[0].isIntersecting; if (synlig) start(); }, { rootMargin: '80px' }).observe(lerret);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  start();
})();
