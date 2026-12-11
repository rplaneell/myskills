/* Smoke test: the results page renders the new warnings and the lane panel without script errors. */
const path = require("path");
const { chromium } = require("/opt/node-tools/node_modules/playwright");
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e)));
  await p.goto("file://" + path.resolve(__dirname, "..", "protquant.html")); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const gelOf = L => ({ name: "t.csv", metric: "vol", bands: L.map(l => ({ lane: l.lane, band: 1, rf: 0.5, vol: l.vol })) });
    const rowsOf = L => L.map(l => ({ lane: l.lane, type: l.type, name: l.name || ("lane " + l.lane), amt: String(l.amt), dil: l.dil == null ? "" : l.dil }));
    const C = []; let ln = 2; [[100, 2], [150, 2], [250, 2], [400, 2], [600, 2]].forEach(([a, n]) => { for (let i = 0; i < n; i++) C.push({ lane: ln++, type: "control", amt: a, vol: 20000 * a * (1 + 0.04 * (i ? 1 : -1)) }); });
    const base = analyse(gelOf(C), rowsOf(C), 0.5, 0.03, null);
    const run = { name: "c", date: "2026", A: base.curve.A, b: base.curve.b, rangeNg: base.curve.rangeNg, ss: base.curve.ssUsed, df: base.curve.dfUsed, pts: base.curve.pts };
    LIB.runs = [run]; LIB.useSaved = true; const kept = activeCurve();
    const L = [{ lane: 2, type: "control", amt: 100, vol: 2.0e6 }, { lane: 3, type: "control", amt: 300, vol: 6.0e6 },
      { lane: 4, type: "sample", name: "S1", amt: 11.25, dil: 3, vol: 20000 * 520 }, { lane: 5, type: "sample", name: "S2", amt: 11.25, dil: 3, vol: 20000 * 200 },
      { lane: 6, type: "sample", name: "6 MOCK", amt: 11.25, dil: "", vol: 3.0e6 }, { lane: 7, type: "sample", name: "S3", amt: 11.25, dil: "", vol: 20000 * 150 }];
    GEL = gelOf(L); ROWS = rowsOf(L); GEL_KIND = "sample"; GEL_NAME = "t.csv";
    STATE = analyse(GEL, ROWS, 0.5, 0.03, kept); window.__state = STATE; STATE.gel = GEL;
    renderCurve(); renderResult();
    return { msgs: STATE.msgs, curveHasWarn: document.getElementById("curveWrap").innerHTML.includes("highest control"),
      panel: (document.querySelector(".rng-panel summary") || {}).textContent || null,
      advice: STATE.L.filter(x => x.type === "sample").map(x => [x.lane, x.zone, rangeAdvice(x, STATE.curve)]) };
  });
  console.log(JSON.stringify(r, null, 1)); console.log("script errors:", errs.length ? errs.join(" | ") : "none");
  await b.close(); process.exit(errs.length ? 1 : 0);
})();
