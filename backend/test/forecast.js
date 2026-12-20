import test from "node:test";
import assert from "node:assert/strict";
import { forecast, sales, identity } from "@field/survey";
const geo = { latitude: "23", longitude: "72" };
const outlet = {
  [sales[0]]: "100",
  [sales[1]]: "100",
  [sales[2]]: "20",
  [identity[8]]: "0",
};
const run = (settings = {}, ros = [outlet]) =>
  forecast({ forecast: settings, ros, geo });
test("equal weights split transferable annual sales and exclude captive HSD", () => {
  const { base: b } = run();
  assert.deepEqual([b.ms, b.hsd, b.total, b.monthly], [50, 40, 90, 7.5]);
});
test("direction, corridor overlap and detour change access", () => {
  const rows = [{ ...outlet, flow: { shared: 50, forwardPct: 80 } }];
  assert.equal(run({ reverse: "blocked" }, rows).base.total, 36);
  assert.equal(run({ reverse: "blocked", forward: "blocked" }).base.total, 0);
  assert.ok(run({ reverse: "detour", reverseKm: 2 }, rows).base.total < 45);
  assert.ok(run({ reverse: "detour" }).error);
  assert.ok(run({}, [{ ...outlet, flow: { shared: 101 } }]).error);
});
test("entered road distance overrides GPS and controls decay", () => {
  const model = run({}, [{ ...outlet, geo, [identity[8]]: 3 }]);
  assert.ok(Math.abs(model.base.total - 60) < 1e-8);
  const [a, b, c] = model.scenarios;
  assert.ok(a.total < b.total && b.total < c.total && c.total <= 180);
});
test("GPS fallback and nearby competition give three equal weights", () => {
  const row = { ...outlet, geo, [identity[8]]: "" };
  const m = run({}, [row, row]);
  assert.equal(m.entries[0].source, "GPS");
  assert.equal(m.entries[0].fraction, 1 / 3);
  assert.ok(Math.abs(m.base.total - 120) < 1e-8);
});
test("distinguish missing data from zero and report partial coverage", () => {
  const missing = { ...outlet, [identity[8]]: "" };
  assert.equal(run({}, [missing]).base, null);
  assert.equal(
    run({}, [{ ...outlet, [sales[0]]: 0, [sales[1]]: 0 }]).base.total,
    0,
  );
  const m = run({}, [outlet, missing, {}]);
  assert.equal(m.used, 1);
  assert.match(m.warnings[0], /2 outlet/);
});
const strong = {
  ...outlet,
  Canopy: "Yes",
  Automation: "Yes",
  "Credit available": "Yes",
  "Frontage (m)": 30,
  "Depth (m)": 40,
  [sales[12]]: 4.5,
};
test("88 points leave 12 percent open and 6 percent capture at equal access", () => {
  const m = run({}, [strong]);
  assert.equal(m.entries[0].score.total, 88);
  assert.ok(Math.abs(m.base.total - 10.8) < 1e-8);
  assert.equal(m.roadMonthly, 7.5);
  assert.equal(
    run({ forward: "blocked", reverse: "blocked" }, [strong]).base.total,
    0,
  );
});
test("area capped, CSS fallback, credit contradiction and incomplete factors", () => {
  const perfect = {
    ...strong,
    "Depth (m)": 100,
    [sales[12]]: "",
    [sales[10]]: 5,
  };
  assert.equal(run({}, [perfect]).base.total, 0);
  assert.equal(run({ benchmark: 1200 }, [strong]).entries[0].score.total, 98);
  assert.ok(
    run({}, [{ ...strong, "Credit available": "No", [sales[3]]: 10 }]).error,
  );
  const m = run({}, [strong, outlet]);
  assert.equal(m.complete, false);
  assert.equal(m.base.monthly, m.roadMonthly);
});
test("fair share uses full MS and HSD including captive sales and one new outlet", () => {
  const m = run({}, [strong, strong]);
  assert.equal(m.gross.total, 400);
  assert.equal(m.fair.ms, 200 / 3);
  assert.equal(m.fair.hsd, 200 / 3);
  assert.equal(m.fair.monthly, 400 / 3 / 12);
  for (const key of ["ms", "hsd", "total", "monthly"])
    assert.ok(
      Math.abs(m.average[key] - (m.proximity[key] + m.fair[key]) / 2) < 1e-9,
    );
});
test("fair share remains independent and average requires matching coverage", () => {
  for (const m of [
    run({}, [strong, outlet]),
    run({}, [strong, { ...strong, [identity[8]]: "" }]),
    run({ forward: "detour" }, [strong, strong]),
  ]) {
    assert.equal(m.fair.total, 400 / 3);
    assert.equal(m.proximity, null);
    assert.equal(m.average, null);
  }
  assert.equal(run({}, [strong, {}]).fair, null);
  const zero = run({}, [{ ...strong, [sales[0]]: 0, [sales[1]]: 0 }]);
  assert.equal(zero.average.monthly, 0);
});
test("worked example shows 7.8, 150 and 78.9 KL per month", () => {
  const m = run({}, [
    { ...strong, [sales[0]]: 1200, [sales[1]]: 2400, flow: { shared: 50 } },
  ]);
  assert.ok(Math.abs(m.proximity.monthly - 7.8) < 1e-9);
  assert.equal(m.fair.monthly, 150);
  assert.ok(Math.abs(m.average.monthly - 78.9) < 1e-9);
});
