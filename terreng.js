/* www.builtly.ai: terrenget i toppen av forsiden. Kilde: tools/nettsted/terreng.js.
   Høydekurver over et støyfelt som driver sakte, tegnet med marching squares. Hver fjerde kurve er en
   tellekurve, én er turkis, og pekeren løfter terrenget litt der den står. Målepunktene blinker rolig.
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
  function grad(h, x, y, z) {
    h &= 15;
    var u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  }
  function stoy(x, y, z) {
    var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
    var u = myk(x), v = myk(y), w = myk(z);
    var A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    function bl(a, b, t) { return a + t * (b - a); }
    return bl(
      bl(bl(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), bl(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
      bl(bl(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), bl(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v),
      w);
  }

  var W = 0, H = 0, steg = 20, kol = 0, rad = 0, felt = null;
  function maal() {
    var r = vert.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    lerret.width = Math.round(W * dpr); lerret.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    steg = W < 700 ? 16 : 20;
    kol = Math.ceil(W / steg) + 1; rad = Math.ceil(H / steg) + 1;
    felt = new Float32Array(kol * rad);
    maalTekst();
  }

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
  var PUNKTER = [[0.72, 0.13, 0.0], [0.83, 0.62, 2.3], [0.93, 0.24, 4.1], [0.61, 0.67, 5.6]]; // x, y, fase

  // Teksten eier flaten: et målepunkt som ville havnet oppå en linje med tekst eller logostripen, tegnes ikke.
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
  }
  function fri(x, y) {
    for (var i = 0, b; i < sperret.length; i++) { b = sperret[i]; if (x > b[0] - 28 && x < b[2] + 28 && y > b[1] - 22 && y < b[3] + 22) return false; }
    return true;
  }

  function fyllFelt(t) {
    var s = 1 / (W < 700 ? 300 : 460), i, j, x, y, v, dx, dy, k = 0;
    var loft = mus.styrke * 0.5, r2 = 2 * 170 * 170;
    for (j = 0; j < rad; j++) {
      y = j * steg;
      for (i = 0; i < kol; i++) {
        x = i * steg;
        v = stoy(x * s + t * 0.030, y * s * 1.2, t * 0.045) + 0.45 * stoy(x * s * 2.2 + 7.3, y * s * 2.2 + 3.1, t * 0.07);
        if (loft > 0.001) { dx = x - mus.x; dy = y - mus.y; v += loft * Math.exp(-(dx * dx + dy * dy) / r2); }
        felt[k++] = v;
      }
    }
  }

  // Én kurve: gå gjennom rutene og legg linjestykkene der feltet krysser nivået.
  function kurve(L) {
    var i, j, a, b, c, d, n, x, y, t1, t2, t3, t4;
    ctx.beginPath();
    for (j = 0; j < rad - 1; j++) {
      for (i = 0; i < kol - 1; i++) {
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

  function tegn(t) {
    fyllFelt(t);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var k = -ANTALL; k <= ANTALL; k++) {
      if (k === 2) { ctx.strokeStyle = 'rgba(13,148,136,.62)'; ctx.lineWidth = 1.25; }
      else if (k % 4 === 0) { ctx.strokeStyle = 'rgba(19,24,32,.20)'; ctx.lineWidth = 1; }
      else { ctx.strokeStyle = 'rgba(19,24,32,.095)'; ctx.lineWidth = 1; }
      kurve(k * NIVAA + 0.013);
    }
    if (W < 900) return;
    // Målepunktene: et lite kryss, og en ring som brer seg ut og blekner.
    PUNKTER.forEach(function (p) {
      var x = Math.round(p[0] * W) + 0.5, y = Math.round(p[1] * H) + 0.5;
      if (!fri(x, y)) return;
      var f = ((t * 0.16 + p[2]) % 6.283) / 6.283;      // 0–1, én runde på rundt 40 sekunder
      ctx.strokeStyle = 'rgba(19,24,32,.38)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); ctx.stroke();
      ctx.fillStyle = 'rgba(13,148,136,.9)';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      if (f < 0.22 && !rolig) {
        var g = f / 0.22;
        ctx.strokeStyle = 'rgba(13,148,136,' + (0.5 * (1 - g)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, 4 + 26 * g * (2 - g), 0, 6.2832); ctx.stroke();
      }
    });
  }

  var tid = 14, forrige = 0, synlig = true, ramme = 0, bilder = 0;
  function steget(naa) {
    ramme = 0;
    if (!synlig || document.hidden) return;
    ramme = requestAnimationFrame(steget);
    if (naa - forrige < 32) return;                        // rundt 30 bilder i sekundet er nok
    var dt = forrige ? Math.min(0.1, (naa - forrige) / 1000) : 0.033;
    forrige = naa;
    tid += dt;
    mus.x += (mus.mx - mus.x) * 0.08; mus.y += (mus.my - mus.y) * 0.08;
    mus.styrke += (mus.paa - mus.styrke) * 0.05;
    if (++bilder % 90 === 0) maalTekst();                  // språkbytte flytter teksten uten å endre høyden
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
