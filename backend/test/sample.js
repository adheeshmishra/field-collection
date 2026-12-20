import test from "node:test";
import assert from "node:assert/strict";
import { sampleSurvey } from "../../frontend/src/services/sample.js";
import { issue, counts, area, outlet } from "@field/survey";
import { generateReport } from "../src/services/report.js";
test("sample needs only site coordinates and never signs a field visit", async () => {
  const d = sampleSurvey({ [area[1]]: "20 Dec 2026" });
  assert.match(issue(d), /latitude/);
  assert.ok(counts.every((k) => !d[k]));
  assert.ok(d.ros.every((r) => outlet.every((k) => r[k])));
  d.geo = { latitude: "23.05", longitude: "72.45", source: "manual" };
  assert.equal(issue(d), undefined);
  assert.match(issue({ ...d, sample: false }), /Sign/);
  const pdf = await generateReport(d, "preview");
  assert.equal(pdf.toString("ascii", 0, 4), "%PDF");
});
