import {
  org,
  site,
  area,
  identity,
  sales,
  counts,
  times,
  issue,
} from "@field/survey";
import assert from "node:assert/strict";
import test from "node:test";
import { generateReport } from "../src/services/report.js";
import { geoIssue } from "@field/survey";
const d = {
  ...Object.fromEntries([...org, ...area].map((k) => [k, "Sample"])),
  [site[0]]: "City",
  ros: [
    {
      photos: [],
      [identity[0]]: "Demo RO",
      Company: "Demo",
      [identity[2]]: "TEST",
      [sales[0]]: "100",
      [sales[1]]: "200",
    },
  ],
  signature:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
};
test("survey validation and report with two locations", async () => {
  d.geo = {
    latitude: "23.1212",
    longitude: "72.1234",
    accuracy: 5,
    capturedAt: new Date().toISOString(),
    source: "device",
  };
  d.ros[0].geo = { latitude: "0", longitude: "0", source: "manual" };
  assert.equal(issue(d), undefined);
  d[counts[0]] = "1";
  assert.equal(issue(d), undefined); // paused counts cannot block old drafts
  times.forEach((k) => (d[k] = "09:00"));
  counts.forEach((k, i) => (d[k] = i % 2 ? "2" : "10"));
  assert.equal(issue(d), undefined);
  const pdf = await generateReport(d, "test");
  assert.equal(pdf.toString("ascii", 0, 4), "%PDF");
  assert.match(pdf.toString("latin1"), /%%EOF/);
  assert.match(
    issue({ ...d, geo: { latitude: "-91", longitude: "0" } }),
    /latitude/,
  );
});
test("location is optional but incomplete or out-of-range coordinates fail", () => {
  assert.equal(geoIssue(null), undefined);
  assert.ok(geoIssue({ latitude: "0", longitude: "181" }));
  assert.ok(geoIssue({ latitude: "", longitude: "23" }));
  assert.equal(geoIssue({ latitude: "-90", longitude: "180" }), undefined);
});
