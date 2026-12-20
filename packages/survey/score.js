import { sales, site } from "./index.js";
export const factors = ["Canopy", "Credit", "Automation", "Area", "Service"];
export const weights = [10, 30, 10, 30, 20];
const yn = (v) => (v === "Yes" ? 1 : v === "No" ? 0 : null);
const num = (v) => (v == null || !String(v).trim() ? null : Number(v));
export function score(r, benchmark = 1800) {
  const front = num(r[site[3]]),
    depth = num(r[site[4]]);
  const area = front > 0 && depth > 0 ? front * depth : null;
  const google = num(r[sales[12]]),
    rating = google ?? num(r[sales[10]]);
  const credit = num(r[sales[3]]);
  const source = google != null ? "Google" : "CSS";
  const values = [
    yn(r.Canopy),
    yn(r["Credit available"]) ?? (credit > 0 ? 1 : null),
    yn(r.Automation),
    area ? Math.min(1, area / benchmark) : null,
    rating != null && rating >= 0 && rating <= 5 ? rating / 5 : null,
  ];
  const points = values.map((v, i) => (v == null ? null : v * weights[i]));
  const gaps = factors.filter((_, i) => points[i] == null);
  const total = gaps.length ? null : points.reduce((a, b) => a + b, 0);
  return {
    area,
    rating,
    source,
    points,
    gaps,
    total,
    gap: total == null ? null : Math.max(0, 1 - total / 100),
  };
}
export function explanation(m) {
  const rows = m.entries.filter((r) => !r.missing && r.score.total != null);
  const leader = rows.sort((a, b) => b.combined - a.combined)[0];
  const n = (x) => x.toFixed(2);
  return [
    "Canopy earns 10 points, credit availability 30 and automation 10.",
    "Positive HSD credit sales imply credit when availability is blank.",
    "Area earns up to 30 points in proportion to frontage × depth against " +
      m.benchmark +
      " m².",
    "Google reviews earn 4 points per star, with CSS as a fallback.",
    "An 88-point outlet leaves 12% potentially open to switching.",
    "If the site wins 25% of that pool, it captures 3% of eligible sales.",
    ...(leader && m.complete
      ? [
          leader.name +
            " · " +
            n(leader.pool / 12) +
            " eligible KL/month × " +
            n(leader.score.gap * 100) +
            "% open × " +
            n(leader.road * 100) +
            "% road share = " +
            n(leader.combined / 12) +
            " KL/month.",
        ]
      : []),
    "The score measures facilities and service. Switching behaviour remains uncertain.",
    "A perfect score implies zero switching under this rule, even when access or price improves. Treat the result as a planning scenario.",
    "For a stronger forecast, compare the proposed and existing offers, including credit terms, queues and price.",
    "Estimate switching rates from sales before and after comparable openings, then test on separate locations.",
  ];
}

export function roadSteps(m) {
  return [
    "Exclude captive diesel from each outlet’s sales.",
    "Add the detour to the site distance. Blocked approaches receive zero weight.",
    "Site weight = relative attractiveness / (1 + (distance / " +
      m.half +
      " km)²). The incumbent starts at 1.",
    "Other outlets add competition according to GPS separation and shared traffic.",
    "Divide site weight by total weight, average by direction and multiply by shared traffic.",
    m.complete
      ? "Multiply road share by each outlet’s switching percentage."
      : "Use road share alone until all included outlets have scores.",
    "Apply capture to eligible annual sales and divide by 12. New demand and seasonality are excluded.",
  ];
}
