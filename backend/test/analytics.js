import test from "node:test";
import assert from "node:assert/strict";
import {
  analyse,
  area,
  sales,
  identity,
  amenities,
  issue,
  pct,
  distanceKm,
} from "@field/survey";
import { sampleSurvey } from "../../frontend/src/services/sample.js";
import { generateReport } from "../src/services/report.js";
const point = (latitude) => ({ latitude, longitude: 72, source: "manual" });
function fixture() {
  return sampleSurvey({ [area[1]]: "20 Dec 2026", geo: point(23) });
}
test("shares, index, facility scoring and paired traffic", () => {
  const d = fixture();
  for (let i = 0; i < 11; i++) {
    d[i + "-0"] = "100";
    d[i + "-1"] = "5";
  }
  const a = analyse(d);
  assert.deepEqual(a.total, [2040, 3120, 5160]);
  assert.equal(pct(a.rows[0].vol[2], a.avg[2]), "130.2%");
  assert.equal(new Set(amenities).size, 19);
  assert.equal(a.rows[0].yes, 16);
  assert.equal(a.traffic[0].observed, 11);
  d["0-0"] = "0";
  d["0-1"] = "0";
  delete d["1-0"];
  delete d["1-1"];
  assert.equal(analyse(d).traffic[0].observed, 10);
});
test("reference selection, missing GPS, bands and co-located outlets", () => {
  const d = fixture();
  d.ros[1].geo = point(23.05);
  assert.equal(analyse(d).bands[6].n, 2);
  d.referenceIndex = 1;
  assert.equal(analyse(d).bands[6].n, 1);
  d.ros[0].geo = point(23);
  assert.equal(analyse(d).bands[2].n, 1);
  assert.equal(distanceKm(d.geo, d.geo), 0);
  d.referenceIndex = 8;
  assert.match(issue(d), /reference/);
});
test("ties, missing facility answers and zero denominators", () => {
  const d = fixture();
  for (const r of d.ros) {
    r[sales[0]] = "0";
    r[sales[1]] = "0";
    delete r[amenities[0]];
  }
  const a = analyse(d);
  assert.deepEqual(
    a.rows.map((x) => x.rank),
    [1, 1],
  );
  assert.equal(a.rows[0].missing, 1);
  assert.equal(pct(0, 0), "-");
});
test("ten outlet report with nearby evidence, long labels and GPS", async () => {
  const d = fixture();
  d.ros = Array.from({ length: 10 }, (_, i) => ({
    ...d.ros[i % 2],
    [identity[0]]: "Long outlet name ".repeat(6) + i,
    [identity[2]]: "ID-" + i,
    geo: point(23 + i * 0.022),
  }));
  d.nearby = {
    ...d.geo,
    source: "Overpass",
    radius: 2000,
    asOf: "2026-12-20",
    outletCount: 1,
    projectCount: 0,
    outlets: [{ name: "Demo location", status: "Fuel outlet", metres: 600 }],
    developments: [],
  };
  assert.equal(issue(d), undefined);
  const a = analyse(d);
  assert.equal(
    a.bands.reduce((n, b) => n + b.n, 0),
    10,
  );
  assert.equal(a.bands[5].n, 5);
  const pdf = await generateReport(d, "ten");
  assert.match(pdf.toString("latin1"), /%%EOF/);
});
