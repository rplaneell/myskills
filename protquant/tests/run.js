/* Regression tests for protquant.html. Loads the page in headless Chromium and calls analyse() directly.
   Usage: node tests/run.js [path to html]   (defaults to ../protquant.html) */
const path = require("path");
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const file = path.resolve(process.argv[2] || path.join(__dirname, "..", "protquant.html"));

const CONTROL_GEL_AMOUNTS = { 95.37: [1820030, 2760710], 152.6: [4182130, 4723430], 244.1: [7446960, 8141860],
  390.6: [13016500, 15021200], 625: [22046200, 19218400], 1000: [30689400, 31641000] };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.goto("file://" + file);
  await page.waitForTimeout(500);

  const results = [];
  const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "   [" + detail + "]" : "")); };

  const out = await page.evaluate(({ CG }) => {
    const R = {};
    const gelOf = (lanes, rf = 0.5) => ({ name: "t.csv", metric: "vol", bands: lanes.map(l => ({ lane: l.lane, band: 1, rf, vol: l.vol })) });
    const rowsOf = lanes => lanes.map(l => ({ lane: l.lane, type: l.type, name: l.name || ("lane " + l.lane), amt: String(l.amt), dil: l.dil == null ? "" : l.dil }));
    // seeded noise
    let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    const ctrlGel = (amts, f, dup, noise) => { const L = []; let ln = 2; amts.forEach(a => { for (let d = 0; d < dup; d++) L.push({ lane: ln++, type: "control", amt: a, vol: f(a) * Math.pow(10, noise * gauss() / 2.3026) }); }); return L; };
    const NOISE = 0.14;   /* about 15 % lane to lane scatter, as in the real control gel */
    const runC = L => analyse(gelOf(L), rowsOf(L), 0.5, 0.03, null);
    const keep = S => pooledCurve([{ name: "c", date: "2026", A: S.curve.A, b: S.curve.b, rangeNg: S.curve.rangeNg, ss: S.curve.ssUsed, df: S.curve.dfUsed, pts: S.curve.pts }]);

    // T1: the real control gel of the user
    { const L = []; let ln = 2; Object.keys(CG).forEach(k => CG[k].forEach(v => L.push({ lane: ln++, type: "control", amt: +k, vol: v })));
      const S = runC(L); R.t1 = { mode: S.mode, range: S.curve && S.curve.rangeNg, studyOn: !!(S.curve && S.curve.study), why: S.curve && S.curve.studyWhy }; }
    // T2: single lanes (no duplicates), saturating top: exact power law b=1.1 up to 400 ng then flat-ish
    { const sat = a => 20000 * Math.pow(Math.min(a, 400), 1.1) * (a > 400 ? Math.pow(a / 400, 0.35) : 1);
      const L = ctrlGel([50, 100, 200, 400, 800, 1600], sat, 1, 0); const S = runC(L); R.t2 = { mode: S.mode, range: S.curve && S.curve.rangeNg }; }
    // T3: clean power law: how often is the top wrongly trimmed?   T3b: real 25 % saturation at the top: how often is it caught?
    const sim = (noise, saturate) => { let hit = 0, n = 200, ok = 0;
      for (let i = 0; i < n; i++) { const L = ctrlGel([95, 150, 250, 400, 625, 1000], a => 15000 * Math.pow(a, 1.05) * (saturate && a > 500 ? Math.pow(a / 500, -0.45) : 1), 2, noise); const S = runC(L);
        if (S.mode === "A") { ok++; if (S.curve.rangeNg[1] < (saturate ? 1000 : 625)) hit++; } }
      return { n, ok, hit }; };
    R.t3 = sim(NOISE, false); R.t3b = sim(NOISE, true); R.t3c = sim(0.07, false); R.t3d = sim(0.07, true);
    // library curve for the sample gel tests: clean series 100..800
    seed = 777;
    const base = runC(ctrlGel([100, 150, 250, 400, 600], a => 20000 * Math.pow(a, 1), 2, 0.03)); const kept = keep(base); R.base = { mode: base.mode, range: base.curve.rangeNg };
    const smp = (lane, name, ng, dil) => ({ lane, type: "sample", name, amt: 10, dil: dil == null ? "" : dil, vol: 20000 * Math.pow(ng, 1) });
    // T4: samples above the highest control on the gel; two controls only
    { const L = [{ lane: 2, type: "control", amt: 100, vol: 20000 * 100 }, { lane: 3, type: "control", amt: 300, vol: 20000 * 300 }, smp(4, "A", 500), smp(5, "B", 550), smp(6, "C", 200)];
      const S = analyse(gelOf(L), rowsOf(L), 0.5, 0.03, kept); R.t4 = { msgs: S.msgs, extrap: S.L.filter(r => r.type === "sample").map(r => r.extrap || null) }; }
    // T5: lane named MOCK typed as sample; samples barely above it
    { const L = [{ lane: 2, type: "control", amt: 100, vol: 2.0e6 }, { lane: 3, type: "control", amt: 400, vol: 8.0e6 }, smp(4, "Sample 1", 550), { lane: 5, type: "sample", name: "6 MOCK 6W wed ", amt: 10, dil: "", vol: 5.8e6 }, { lane: 6, type: "sample", name: "Sample 2", amt: 10, dil: "", vol: 6.3e6 }, smp(7, "Sample 3", 380)];
      const S = analyse(gelOf(L), rowsOf(L), 0.5, 0.03, kept); R.t5 = { zones: S.L.map(r => [r.lane, r.type, r.zone || null]), msgs: S.msgs }; }
    // T6: one sample lane has no dilution while the others have one
    { const L = [{ lane: 2, type: "control", amt: 100, vol: 2.0e6 }, { lane: 3, type: "control", amt: 400, vol: 8.0e6 }, smp(4, "S1", 200, 3), smp(5, "S2", 220, 3), smp(6, "S3", 210, "")];
      const S = analyse(gelOf(L), rowsOf(L), 0.5, 0.03, kept); R.t6 = { msgs: S.msgs }; }
    // T6b: nobody has a dilution: no warning
    { const L = [{ lane: 2, type: "control", amt: 100, vol: 2.0e6 }, { lane: 3, type: "control", amt: 400, vol: 8.0e6 }, smp(4, "S1", 200), smp(5, "S2", 220)];
      const S = analyse(gelOf(L), rowsOf(L), 0.5, 0.03, kept); R.t6b = { msgs: S.msgs }; }
    // T7: a lane close to the top of the range inside it: advice expected
    { const hi = kept.rangeNg[1]; const L = [{ lane: 2, type: "control", amt: 100, vol: 2.0e6 }, { lane: 3, type: "control", amt: 400, vol: 8.0e6 }, smp(4, "Near top", hi * 0.9), smp(5, "Middle", Math.sqrt(kept.rangeNg[0] * hi))];
      const S = analyse(gelOf(L), rowsOf(L), 0.5, 0.03, kept); R.t7 = { hi, rows: S.L.filter(r => r.type === "sample").map(r => ({ n: r.name, zone: r.zone, ng: r.ngRead, advice: rangeAdvice(r, S.curve) })) }; }
    // T8: stale frozen kDa
    { const info = { marker_name: "m", marker_fit: "line", marker_points: "0.067:200|0.179:116.3|0.212:97.4|0.33:66.3|0.436:55.4|0.6:36.5|0.698:31|0.838:14.4|0.899:6|0.955:2.5", protein_band_kda: "203.8" };
      const c = window.calFromInfo(info); const d = window.calDescribe(c, 0.5); R.t8 = { kda: d && d.kda, frozen: d && d.frozen }; }
    return R;
  }, { CG: CONTROL_GEL_AMOUNTS });

  console.log(JSON.stringify(out, null, 1).slice(0, 4000));
  // expectations
  check("T1 real control gel: 1000 ng is not kept as linear (it reads 72 % of what was loaded)", out.t1.mode === "A" && out.t1.range[1] < 1000, "range " + out.t1.range);
  check("T2 no duplicates (classic path): saturated top is trimmed", out.t2.mode === "A" && out.t2.range[1] <= 400 * 1.01, "range " + out.t2.range);
  check("T3 clean series, 15 % scatter: top wrongly trimmed in under 8 % of 200 runs", out.t3.hit / out.t3.ok < 0.08, out.t3.hit + "/" + out.t3.ok);
  check("T3b 25 % saturation, 15 % scatter: caught in over 55 % of 200 runs (the original tool: about 15 %)", out.t3b.hit / out.t3b.ok > 0.55, out.t3b.hit + "/" + out.t3b.ok);
  check("T3c clean series, 7 % scatter: top wrongly trimmed in under 8 % of 200 runs", out.t3c.hit / out.t3c.ok < 0.08, out.t3c.hit + "/" + out.t3c.ok);
  check("T3d 25 % saturation, 7 % scatter: caught in over 85 % of 200 runs", out.t3d.hit / out.t3d.ok > 0.85, out.t3d.hit + "/" + out.t3d.ok);
  check("T4 samples above the gel's own top control are flagged", out.t4.extrap.slice(0, 2).every(Boolean) && !out.t4.extrap[2] && out.t4.msgs.some(m => /highest control/i.test(m)), JSON.stringify(out.t4.extrap));
  check("T5 lane named MOCK is used as mock; sample not clearly above it is flagged", out.t5.zones.find(z => z[0] === 5)[1] === "mock" && out.t5.zones.find(z => z[0] === 6)[2] === "mock" && out.t5.zones.find(z => z[0] === 4)[2] === "ok", JSON.stringify(out.t5.zones));
  check("T6 blank dilution among diluted lanes is reported", out.t6.msgs.some(m => /no dilution/i.test(m)), "");
  check("T6b no dilution anywhere: no such warning", !out.t6b.msgs.some(m => /no dilution/i.test(m)), "");
  check("T7 lane near the ceiling gets dilution advice, the middle one does not", out.t7.rows[0].advice && !out.t7.rows[1].advice, JSON.stringify(out.t7.rows.map(r => r.advice)));
  check("T8 frozen kDa that disagrees with the marker fit is not trusted", out.t8.kda && out.t8.kda < 60, "kda " + (out.t8.kda && out.t8.kda.toFixed(1)));
  check("page loads without script errors", errors.length === 0, errors.join(" | ").slice(0, 300));
  await browser.close();
  const failed = results.filter(r => !r.ok).length;
  console.log("\n" + (results.length - failed) + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
})();
