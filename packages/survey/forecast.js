import { score } from "./score.js";
import { identity, sales, geoIssue } from "./index.js";
import { distanceKm } from "./analytics.js";

// All distances are in km. Only the annual volumes of surveyed outlets supply demand.
export const defaults = {
  forward: "direct",
  reverse: "direct",
  benchmark: 1800,
  halfKm: 3,
  strength: 100,
  forwardKm: 0,
  reverseKm: 0,
  shared: 100,
  forwardPct: 50,
};
export const accessLabels = {
  direct: "Direct entry",
  detour: "Via detour",
  blocked: "No access",
};
export const directions = ["forward", "reverse"];
const blank = (v) => v == null || String(v).trim() === "";
const number = (v, fallback = null) => (blank(v) ? fallback : Number(v));
const valid = (v, min, max) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

export function forecastIssue(d) {
  const f = d.forecast || {};
  if (!valid(number(f.benchmark, defaults.benchmark), 1, 1000000))
    return "Enter a valid full-score area (1 to 1,000,000 m²)";
  for (const key of directions) {
    const access = f[key] || defaults[key];
    if (!Object.hasOwn(accessLabels, access)) return "Check road access";
    if (access === "detour" && !valid(number(f[key + "Km"]), 0.001, 1000))
      return "Enter the extra round-trip distance for the " + key + " detour";
  }
  if (!valid(number(f.halfKm, defaults.halfKm), 0.01, 1000))
    return "Check the distance scale (0.01 to 1000 km)";
  if (!valid(number(f.strength, defaults.strength), 0, 1000))
    return "Check site attractiveness (0 to 1000%)";
  for (const [i, r] of d.ros.entries()) {
    if (r["Credit available"] === "No" && Number(r[sales[3]]) > 0)
      return (
        "Outlet " + (i + 1) + " has credit sales. Check credit availability."
      );
    for (const key of ["shared", "forwardPct"]) {
      if (!valid(number(r.flow?.[key], defaults[key]), 0, 100))
        return "Check traffic percentages for outlet " + (i + 1);
    }
  }
}

function diversion(d) {
  const error = forecastIssue(d);
  if (error) return { error };
  const f = d.forecast || {};
  const benchmark = number(f.benchmark, defaults.benchmark);
  const half = number(f.halfKm, defaults.halfKm);
  const strength = number(f.strength, defaults.strength) / 100;
  const access = directions.map((k) => ({
    type: f[k] || defaults[k],
    extra: f[k] === "detour" ? +f[k + "Km"] : 0,
  }));
  const decay = (km) => 1 / (1 + (km / half) ** 2);
  const gps = (r) => (!geoIssue(r.geo) ? r.geo : null);
  const entries = d.ros.map((r, i) => {
    const road = number(r[identity[8]]);
    const km = road ?? distanceKm(gps(d), gps(r));
    const [ms, hsd, captive] = sales.slice(0, 3).map((k) => number(r[k]));
    const shared = number(r.flow?.shared, defaults.shared) / 100;
    const forward = number(r.flow?.forwardPct, defaults.forwardPct) / 100;
    let missing = "";
    if (!valid(ms, 0, 999999999) || !valid(hsd, 0, 999999999))
      missing = "Sales missing or invalid";
    else if (!valid(captive ?? 0, 0, 100)) missing = "Check captive diesel";
    else if (!valid(km, 0, 999999999) && shared > 0)
      missing = "Distance missing or invalid";
    return {
      i,
      score: score(r, benchmark),
      name: r[identity[0]] || "Outlet " + (i + 1),
      km,
      source: road != null ? "Entered" : km != null ? "GPS" : "-",
      ms,
      hsd,
      captive,
      shared,
      forward,
      missing,
      assumedFlow: blank(r.flow?.shared) || blank(r.flow?.forwardPct),
    };
  });
  const eligible = entries.filter((e) => !e.missing);
  const warnings = [];
  let unknownPairs = 0;
  for (const row of eligible) {
    // The incumbent always has unit weight at its own demand anchor.
    row.competition = 1;
    for (const other of eligible) {
      if (other === row || !row.shared || !other.shared) continue;
      const distance = distanceKm(gps(d.ros[row.i]), gps(d.ros[other.i]));
      if (distance == null) {
        if (row.i < other.i) unknownPairs++;
        continue;
      }
      row.competition += other.shared * decay(distance);
    }
  }
  function scenario(multiplier) {
    let ms = 0,
      hsd = 0;
    for (const row of eligible) {
      const road = access.reduce((sum, leg, j) => {
        if (!row.shared || leg.type === "blocked") return sum;
        const weight = strength * multiplier * decay(row.km + leg.extra);
        return (
          sum +
          (row.shared * (j ? 1 - row.forward : row.forward) * weight) /
            (row.competition + weight)
        );
      }, 0);
      const pool = row.ms + row.hsd * (1 - (row.captive ?? 0) / 100);
      const fraction = road * (complete ? row.score.gap : 1);
      const petrol = row.ms * fraction;
      const diesel = row.hsd * (1 - (row.captive ?? 0) / 100) * fraction;
      ms += petrol;
      hsd += diesel;
      if (multiplier === 1)
        Object.assign(row, {
          pool,
          road,
          fraction,
          petrol,
          diesel,
          combined: petrol + diesel,
        });
    }
    return { ms, hsd, total: ms + hsd, monthly: (ms + hsd) / 12, multiplier };
  }

  const scored = eligible.filter((r) => r.score.total != null);
  const complete = scored.length === eligible.length;
  const scenarios = [0.5, 1, 2].map(scenario);
  const roadMonthly = eligible.reduce((a, r) => a + (r.pool * r.road) / 12, 0);
  const openMonthly = scored.reduce(
    (a, r) => a + (r.pool * r.score.gap) / 12,
    0,
  );
  const poolMonthly = eligible.reduce((a, r) => a + r.pool / 12, 0);
  const excluded = entries.length - eligible.length;
  if (excluded)
    warnings.push(
      excluded + " outlet(s) excluded. See the contribution table.",
    );
  if (!complete)
    warnings.push(
      "Road-only preview. Complete the missing factors for every included outlet to apply the switching model.",
    );
  if (eligible.some((r) => r.source === "GPS"))
    warnings.push(
      "GPS distances are straight lines. Enter road distances where possible.",
    );
  if (unknownPairs)
    warnings.push(
      unknownPairs +
        " outlet pair(s) lack GPS. Missing competition can inflate the estimate.",
    );
  if (eligible.some((r) => r.assumedFlow))
    warnings.push(
      "Blank traffic inputs assume 100% shared traffic and an even directional split.",
    );
  if (eligible.some((r) => r.captive == null && r.hsd > 0))
    warnings.push("Missing captive diesel percentages are treated as zero.");
  if (!f.forward || !f.reverse)
    warnings.push("Unspecified approaches assume direct access.");
  if (eligible.length === 1)
    warnings.push(
      "Only one outlet contributes data. Check competitor coverage.",
    );
  if (d.nearby?.outletCount)
    warnings.push(
      d.nearby.outletCount +
        " mapped fuel points in the site search. Only surveyed outlets enter the calculation.",
    );
  return {
    benchmark,
    complete,
    roadMonthly,
    openMonthly,
    poolMonthly,
    entries,
    scenarios,
    base: eligible.length ? scenarios[1] : null,
    warnings,
    access,
    half,
    strength,
    used: eligible.length,
    volume: eligible.reduce((n, r) => n + r.ms + r.hsd, 0),
  };
}

function volume(ms, hsd) {
  return { ms, hsd, total: ms + hsd, monthly: (ms + hsd) / 12 };
}
const display = (n) =>
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export function forecast(d) {
  const model = diversion(d);
  const count = d.ros.length;
  const totals = [0, 0];
  let ready = count > 0;
  for (const r of d.ros) {
    for (let i = 0; i < 2; i++) {
      const v = number(r[sales[i]]);
      if (valid(v, 0, 999999999)) totals[i] += v;
      else ready = false;
    }
  }
  const gross = ready ? volume(...totals) : null;
  const fair = ready
    ? volume(totals[0] / (count + 1), totals[1] / (count + 1))
    : null;
  const proximity =
    ready && model.complete && model.used === count ? model.base : null;
  const average = proximity
    ? volume((proximity.ms + fair.ms) / 2, (proximity.hsd + fair.hsd) / 2)
    : null;
  const methods = [
    {
      name: "A · Proximity + facilities",
      result: proximity,
      reason:
        "How much could we win from each outlet? Remove captive diesel, then multiply the remaining monthly sales by the percentage open to switching and the road share. Add each outlet’s contribution.",
      calculation: proximity
        ? model.entries.map((r) => display(r.combined / 12)).join(" + ") +
          " ≈ " +
          display(proximity.monthly) +
          " KL/month"
        : model.error ||
          "Complete sales, distances and facility scores for every outlet. Partial and road-only previews stay separate.",
    },
    {
      name: "B · Fair share",
      result: fair,
      reason:
        "What if every pump sold equally? Divide all surveyed sales, including captive diesel, by the number of existing outlets plus one for the proposed site.",
      calculation: fair
        ? display(gross.total) +
          " KL/year ÷ 12 = " +
          display(gross.monthly) +
          " KL/month. " +
          display(gross.monthly) +
          " ÷ (" +
          count +
          " + 1) ≈ " +
          display(fair.monthly) +
          " KL/month."
        : "Enter annual petrol and diesel sales for every surveyed outlet. Enter 0 for a confirmed zero.",
    },
    {
      name: "50/50 average",
      result: average,
      reason:
        "Give both estimates equal weight. They describe the same market, so adding them without dividing by two would count it twice.",
      calculation: average
        ? "(" +
          display(proximity.monthly) +
          " + " +
          display(fair.monthly) +
          ") ÷ 2 ≈ " +
          display(average.monthly) +
          " KL/month."
        : "Available once both methods cover every surveyed outlet.",
    },
  ];
  return { ...model, methods, fair, proximity, average, gross };
}
