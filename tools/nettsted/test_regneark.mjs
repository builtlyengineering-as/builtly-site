// Tester for tools/nettsted/regneark.js, beregningene i regnearket på forsiden.
// Hver beregning sjekkes mot et svar som er funnet på en annen måte enn koden regner det: håndregning,
// en annen metode eller numerisk integrasjon. Kjør: node tools/nettsted/test_regneark.mjs
import { createRequire } from 'module';
const R = createRequire(import.meta.url)('./regneark.js');
let feil = 0, antall = 0;
function si(navn, ok, mer) { antall++; if (!ok) feil++; console.log((ok ? 'ok   ' : 'FEIL ') + navn + (mer ? ' (' + mer + ')' : '')); }
function naer(navn, v, fasit, tol) { si(navn, Math.abs(v - fasit) <= tol, v.toFixed(5) + ' mot ' + fasit.toFixed(5) + ' ± ' + tol); }

// --- 1. Kontinuerlig bjelke over tre opplegg ---
{
  const b = R.bjelke(0.5);                                 // lasten midt i første felt: tabellverdiene
  naer('bjelke, last i feltmidte: MB = −3PL/32', b.MB, -3 / 32, 1e-12);
  naer('bjelke, last i feltmidte: RA = 13P/32', b.RA, 13 / 32, 1e-12);
  naer('bjelke, last i feltmidte: RB = 11P/16', b.RB, 11 / 16, 1e-12);
  naer('bjelke, last i feltmidte: RC = −3P/32', b.RC, -3 / 32, 1e-12);
  let verstM = 0, verstLikevekt = 0, verstW = 0, verstSpeil = 0;
  for (let a = 0.05; a < 2; a += 0.05) {
    const k = R.bjelke(a), s = a < 1 ? a : 2 - a;
    verstM = Math.max(verstM, Math.abs(k.MB + s * (1 - s) * (1 + s) / 4));                       // tremomentligningen
    verstLikevekt = Math.max(verstLikevekt, Math.abs(k.RA + k.RB + k.RC - 1), Math.abs(k.RB + 2 * k.RC - a));
    verstSpeil = Math.max(verstSpeil, Math.abs(k.RA - R.bjelke(2 - a).RC));
    // Nedbøyningen på en annen måte: integrer EI·w″ = −M numerisk to ganger, med w = 0 i begge ender.
    const n = 4000, h = 2 / n; let helning = 0, w = 0; const ws = [0];
    for (let i = 0; i < n; i++) { const m0 = R.bjelkeM(k, i * h), m1 = R.bjelkeM(k, (i + 1) * h); const ny = helning - (m0 + m1) / 2 * h; w += (helning + ny) / 2 * h; helning = ny; ws.push(w); }
    for (let i = 0; i <= n; i += 200) verstW = Math.max(verstW, Math.abs(ws[i] - ws[n] * (i / n) - R.bjelkeW(k, i * h)));
    verstW = Math.max(verstW, Math.abs(R.bjelkeW(k, 1)));
  }
  naer('bjelke: MB = −Pab(L + a)/4L² for alle laststillinger', verstM, 0, 1e-12);
  naer('bjelke: kreftene og momentene er i likevekt', verstLikevekt, 0, 1e-12);
  naer('bjelke: speilet last gir speilet svar', verstSpeil, 0, 1e-12);
  naer('bjelke: nedbøyningen er momentlinjen integrert to ganger, og null i B', verstW, 0, 2e-7);
}

// --- 2. Fagverket ---
{
  const r2 = Math.SQRT2, f = R.fagverk(2);                 // lasten i midtknuten: snittmetoden for hånd
  naer('fagverk, last i midten: overgurt −P', f.N[4], -1, 1e-10);
  naer('fagverk, last i midten: overgurt −P (andre felt)', f.N[5], -1, 1e-10);
  naer('fagverk, last i midten: undergurt ved opplegget +P/2', f.N[0], 0.5, 1e-10);
  naer('fagverk, last i midten: endediagonal −P/√2', f.N[6], -r2 / 2, 1e-10);
  naer('fagverk, last i midten: strekkdiagonal +P/√2', f.N[11], r2 / 2, 1e-10);
  naer('fagverk, last i midten: nullstavene er null', Math.abs(f.N[8]) + Math.abs(f.N[9]) + Math.abs(f.N[10]), 0, 1e-10);
  let arbeid = 0;                                          // enhetslastmetoden: δ = Σ N²L/EA når lasten er enhetslasten
  R.STAVER.forEach((s, i) => { const [a, b] = s; arbeid += f.N[i] ** 2 * Math.hypot(R.KNUTER[b][0] - R.KNUTER[a][0], R.KNUTER[b][1] - R.KNUTER[a][1]); });
  naer('fagverk: nedbøyningen under lasten er Σ N²L/EA', -f.u[5], arbeid, 1e-10);
  naer('fagverk: størst nedbøyning står under lasten', f.ned, arbeid, 1e-10);
  let verst = 0, verstSpeil = 0;
  for (let x = 0.1; x < 4; x += 0.13) {                    // knutepunktslikevekt i alle knuter, regnet fra stavkreftene alene
    const g = R.fagverk(x), k = Math.min(3, Math.floor(x)), t = x - k, sum = R.KNUTER.map(() => [0, 0]);
    R.STAVER.forEach((s, i) => { const [a, b] = s, dx = R.KNUTER[b][0] - R.KNUTER[a][0], dy = R.KNUTER[b][1] - R.KNUTER[a][1], L = Math.hypot(dx, dy);
      sum[a][0] += g.N[i] * dx / L; sum[a][1] += g.N[i] * dy / L; sum[b][0] -= g.N[i] * dx / L; sum[b][1] -= g.N[i] * dy / L; });
    sum[k][1] -= 1 - t; sum[k + 1][1] -= t;
    sum[0][1] += 1 - x / 4; sum[4][1] += x / 4;            // opplagerkreftene fra likevekt av hele fagverket
    for (const p of sum) verst = Math.max(verst, Math.abs(p[0]), Math.abs(p[1]));
    const h = R.fagverk(4 - x), SPEIL = [3, 2, 1, 0, 5, 4, 7, 6, 10, 9, 8, 12, 11];
    g.N.forEach((n, i) => { verstSpeil = Math.max(verstSpeil, Math.abs(n - h.N[SPEIL[i]])); });
  }
  naer('fagverk: likevekt i hver knute for alle laststillinger', verst, 0, 1e-10);
  naer('fagverk: speilet last gir speilede stavkrefter', verstSpeil, 0, 1e-10);
}

// --- 3. Lastnedføring og spenning i grunnen ---
{
  const full = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]], tom = full.map(r => r.map(() => 0));
  const N = R.lastned(6, 3, 6, full);
  naer('lastnedføring: innervegg (6 + 3)·6·4 = 216 kN/m', N[1][3], 216, 1e-9);
  naer('lastnedføring: yttervegg er halvparten', N[0][3], 108, 1e-9);
  naer('lastnedføring: alt som står på dekkene kommer ned', N[0][3] + N[1][3] + N[2][3] + N[3][3], 9 * 18 * 4, 1e-9);
  naer('lastnedføring: uten nyttelast står bare egenlasten igjen', R.lastned(6, 3, 6, tom)[2][3], 144, 1e-9);
  naer('lastnedføring: kraften under øverste dekke er ett dekke', N[1][0], 54, 1e-9);
  const skjev = R.lastned(6, 3, 6, [[1, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  naer('lastnedføring: nyttelast i ett felt gir halvparten til veggen på hver side', skjev[0][3] - 72, 9, 1e-9);
  naer('lastnedføring: … og den andre halvparten til naboveggen', skjev[1][3] - 144, 9, 1e-9);
  naer('lastnedføring: … og ingenting til veggene lenger unna', skjev[2][3], 144, 1e-9);
  naer('stripelast: under kanten i overflaten er spenningen halv', R.spenning(0.75, 1e-9, 0, 1.5, 100), 50, 1e-4);
  naer('stripelast: rett under fundamentet er spenningen s0', R.spenning(0, 0, 0, 1.5, 100), 100, 1e-9);
  naer('stripelast: utenfor fundamentet i overflaten er den null', R.spenning(2, 0, 0, 1.5, 100), 0, 1e-9);
  naer('stripelast: z = B/2 under midten gir (1/2 + 1/π)·s0', R.spenning(0, 0.75, 0, 1.5, 100), 100 * (0.5 + 1 / Math.PI), 1e-9);
  naer('stripelast: z = B under midten gir 0,550·s0', R.spenning(0, 1.5, 0, 1.5, 100), 55.0, 0.05);
  let verst = 0;                                           // samme svar ved å summere linjelaster (Flamant): σz = 2p·z³/(π·r⁴)
  for (const [x, z] of [[0, 0.4], [0.5, 1], [1.2, 0.8], [3, 2], [-2, 4], [0.75, 0.3]]) {
    const n = 20000; let s = 0;
    for (let i = 0; i < n; i++) { const xi = -0.75 + 1.5 * (i + 0.5) / n, r2 = (x - xi) ** 2 + z * z; s += 2 * 100 * (1.5 / n) * z ** 3 / (Math.PI * r2 * r2); }
    verst = Math.max(verst, Math.abs(s - R.spenning(x, z, 0, 1.5, 100)));
  }
  naer('stripelast: lik summen av linjelaster over bredden', verst, 0, 1e-5);
  let sum = 0; for (let x = -400; x < 400; x += 0.01) sum += R.spenning(x + 0.005, 2, 0, 1.5, 100) * 0.01;
  naer('stripelast: spenningen over et vannrett snitt bærer hele lasten', sum, 150, 0.2);
}

// --- 4. Skråningsstabilitet ---
{
  // Uten friksjon er Bishop ren momentlikevekt om sentrum: F = c·R²·θ / (areal · arm), regnet her fra flaten som mangekant.
  let verst = 0;
  for (const [xc, yc, tanB] of [[0.3, 1.8, 1], [-0.4, 2.2, 1], [0.8, 1.5, 1.7], [0.1, 3, 0.5]]) {
    const F = R.bishop(xc, yc, tanB, 0, 0.1, 0, 2000);
    if (F === null) { verst = Infinity; continue; }
    const Rr = Math.hypot(xc, yc), xe = xc + Math.sqrt(Rr * Rr - (yc - 1) ** 2), L = 1 / tanB, p = [[0, 0], [L, 1], [xe, 1]];
    const v0 = Math.atan2(1 - yc, xe - xc), v1 = Math.atan2(-yc, -xc), n = 20000;
    let d = v0 - v1; while (d < 0) d += 2 * Math.PI;      // buen fra utgangen på toppen og med klokka ned til foten
    for (let i = 1; i < n; i++) { const v = v0 - d * i / n; p.push([xc + Rr * Math.cos(v), yc + Rr * Math.sin(v)]); }
    let A = 0, Sx = 0;
    for (let i = 0; i < p.length; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length], k = x0 * y1 - x1 * y0; A += k / 2; Sx += (x0 + x1) * k / 6; }
    verst = Math.max(verst, Math.abs(F - 0.1 * Rr * Rr * d / Math.abs(Sx - A * xc)) / F);
  }
  naer('skråning: uten friksjon er Bishop lik momentlikevekt om sentrum', verst, 0, 2e-4);
  const t60 = R.kritisk(Math.tan(Math.PI / 3), 0, 0.191, 0, 400, null), t90 = R.kritisk(Infinity, 0, 0.261, 0, 400, null);
  console.log('     kritisk sirkel β = 60°, φ = 0, c/γH = 0,191: F = ' + t60.F.toFixed(4) + '   β = 90°, c/γH = 0,261: F = ' + t90.F.toFixed(4));
  naer('skråning: Taylors stabilitetstall for β = 60° (0,191) gir F = 1', t60.F, 1, 0.01);
  naer('skråning: loddrett skjæring, Hc = 3,83·c/γ (stabilitetstall 0,261) gir F = 1', t90.F, 1, 0.01);
  const acads = R.kritisk(0.5, Math.tan(19.6 * Math.PI / 180), 3 / (20 * 10), 0, 400, null);
  console.log('     ACADS 1(a): c′ = 3 kPa, φ′ = 19,6°, γ = 20 kN/m³, H = 10 m, 1:2: F = ' + acads.F.toFixed(4));
  naer('skråning: referanseoppgaven ACADS 1(a) gir F nær 1,00', acads.F, 0.99, 0.02);
  const tanB = Math.tan(30 * Math.PI / 180), tanPhi = Math.tan(32 * Math.PI / 180);
  const torr = R.kritisk(tanB, tanPhi, 0.06, 0, 16, null), vaat = R.kritisk(tanB, tanPhi, 0.06, 0.3, 16, null), fin = R.kritisk(tanB, tanPhi, 0.06, 0, 400, null);
  si('skråning: poretrykk senker sikkerheten', vaat.F < torr.F, torr.F.toFixed(3) + ' tørr, ' + vaat.F.toFixed(3) + ' med ru 0,3');
  si('skråning: kohesjon løfter F over tan φ′/tan β', torr.F > tanPhi / tanB, torr.F.toFixed(3) + ' mot ' + (tanPhi / tanB).toFixed(3));
  naer('skråning: 16 lameller (som på lerretet) mot 400', torr.F, fin.F, 0.01);
  const varm = R.kritisk(tanB, tanPhi, 0.06, 0, 16, { xc: torr.xc + 0.04, yc: torr.yc - 0.03 });
  naer('skråning: søket fra forrige bildes sirkel finner samme minimum', varm.F, torr.F, 2e-3);
  let lavest = 9, hoyest = 0;                              // spennet F beveger seg i på lerretet
  for (let b = 24; b <= 38; b += 2) for (let ru = 0; ru <= 0.3001; ru += 0.1) { const k = R.kritisk(Math.tan(b * Math.PI / 180), tanPhi, 0.06, ru, 16, null); lavest = Math.min(lavest, k.F); hoyest = Math.max(hoyest, k.F); }
  console.log('     F på lerretet går mellom ' + lavest.toFixed(2) + ' og ' + hoyest.toFixed(2));
}

console.log(feil ? `\n${feil} av ${antall} feilet` : `\nalle ${antall} besto`);
process.exit(feil ? 1 : 0);
