import test from "node:test";
import assert from "node:assert/strict";
import { band, classify, areaLookup } from "../src/services/areas.js";
import { sampleSurvey } from "../../frontend/src/services/sample.js";
import { generateReport } from "../src/services/report.js";
import { area } from "@field/survey";
const site = { latitude: 23, longitude: 72, source: "manual" };
const elements = [
  { landuse: "residential" },
  { industrial: "port" },
  { landuse: "quarry" },
  { landuse: "commercial" },
  { landuse: "industrial" },
  { amenity: "bus_station" },
  { highway: "construction" },
  { landuse: "proposed" },
  { landuse: "quarry" },
].map((tags, id) => ({ id, type: "node", tags, lat: 23 + id * 0.06, lon: 72 }));
test("site rings do not overlap", () =>
  assert.deepEqual([0, 15, 15.001, 50, 50.001, null].map(band), [
    "Primary",
    "Primary",
    "Secondary",
    "Secondary",
    "Outside",
    "Unknown",
  ]));
test("driver types and projects are separated and bounded", () => {
  const points = classify(elements, site);
  assert.equal(points.length, 8);
  assert.equal(
    new Set(points.filter((p) => p.kind).map((p) => p.kind)).size,
    6,
  );
  assert.equal(points.filter((p) => p.status).length, 2);
});
test("PDF includes both area sections and respects disabled lookup", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ elements }),
  );
  const d = sampleSurvey({ [area[1]]: "20 Dec 2026" });
  d.geo = site;
  await areaLookup(d);
  assert.equal(fetch.mock.callCount(), 0);
  d.includeArea = true;
  const pdf = await generateReport(d, "sample");
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(pdf.slice(0, 4).toString(), "%PDF");
});
