import {
  factors,
  weights,
  roadSteps,
  explanation,
  forecast,
  pct,
  accessLabels,
} from "@field/survey";
import { fmt, clip, teal } from "./layout.js";

export function forecastPage({ page, heading, note, metrics, table }, d) {
  const m = forecast(d);
  page("Proposed site sales estimate");
  heading("Two predictions and their equal-weight average");
  table(
    [
      "Estimate",
      "MS KL/month",
      "HSD KL/month",
      "Total KL/month",
      "Total KL/year",
    ],
    m.methods.map(({ name, result: r }) => [
      name,
      fmt(r && r.ms / 12),
      fmt(r && r.hsd / 12),
      fmt(r?.monthly),
      fmt(r?.total),
    ]),
    [143, 92, 97, 102, 93],
  );
  for (const method of m.methods) {
    heading(method.name);
    note("•  " + method.reason);
    note("•  " + method.calculation.replaceAll("≈", "="), teal);
    if (method.result === m.proximity && m.proximity) {
      const r = m.entries[0];
      note(
        "•  Example from " +
          clip(r.name, 38) +
          " · " +
          fmt(r.pool / 12) +
          " eligible KL/month × " +
          fmt(r.score.gap * 100) +
          "% open × " +
          fmt(r.road * 100) +
          "% road share = " +
          fmt(r.combined / 12) +
          " KL/month.",
      );
    }
  }
  heading("How to interpret the difference");
  note(
    "•  Fair share assumes equal demand regardless of distance, access or customer loyalty. It can overstate sales where customers cannot reach the site.",
  );
  note(
    "•  The average is a planning benchmark. Validate it against comparable openings. All calculations use unrounded values.",
  );
  if (m.error) return;
  page("Method A · Proximity and facilities");
  const b = m.base;
  note(
    "Planning scenario based on existing sales at " +
      m.used +
      " of " +
      m.entries.length +
      " surveyed outlets. Validate against comparable openings before using for investment decisions.",
    teal,
  );
  if (b) {
    heading(
      m.complete
        ? "Facility-adjusted estimate"
        : "Road-only preview · incomplete scores",
    );
    metrics([
      ["KL / month", fmt(b.monthly)],
      ["Annual MS (KL)", fmt(b.ms)],
      ["Annual HSD (KL)", fmt(b.hsd)],
      ["Annual total (KL)", fmt(b.total)],
    ]);
    heading("Sensitivity to site attractiveness");
    table(
      [
        "Scenario",
        "Relative weight",
        "MS KL / month",
        "HSD KL / month",
        "Total KL / month",
      ],
      m.scenarios.map((s, i) => [
        ["Lower", "Base", "Higher"][i],
        fmt(s.multiplier * m.strength * 100) + "%",
        fmt(s.ms / 12),
        fmt(s.hsd / 12),
        fmt(s.monthly),
      ]),
      [80, 100, 105, 110, 115],
    );
  } else note("Insufficient data to estimate demand.");
  heading("Road access and outlet contributions");
  note(
    "Primary direction: " +
      (d.forecast?.direction || "Unspecified") +
      "   |   " +
      m.access
        .map(
          ({ type, extra }, i) =>
            (i ? "Reverse" : "Primary") +
            ": " +
            accessLabels[type] +
            (extra ? " (+" + extra + " km)" : ""),
        )
        .join("   |   "),
  );
  table(
    [
      "Outlet",
      "km / source",
      "Shared",
      "Primary",
      "Capture",
      "MS / mo",
      "HSD / mo",
      "KL / mo",
    ],
    m.entries.map((r) => [
      clip(r.name, 35),
      ...(r.missing
        ? [r.missing, "-", "-", "-", "-", "-", "-"]
        : [
            fmt(r.km) + " " + r.source,
            pct(r.shared, 1),
            pct(r.forward, 1),
            pct(r.fraction, 1),
            fmt(r.petrol / 12),
            fmt(r.diesel / 12),
            fmt(r.combined / 12),
          ]),
    ]),
    [105, 76, 55, 55, 55, 55, 55, 57],
  );
  if (b) {
    heading("Monthly volume bridge · KL");
    table(
      [
        "Surveyed",
        "Excluding captive",
        "Open to switching",
        "Road only",
        "Method A",
      ],
      [
        [
          fmt(m.volume / 12),
          fmt(m.poolMonthly),
          fmt(m.complete ? m.openMonthly : null),
          fmt(m.roadMonthly),
          fmt(m.complete ? b.monthly : null),
        ],
      ],
      [90, 115, 120, 100, 102],
    );
    note(
      "Road only applies access and competition to eligible sales. Method A applies those same shares to each outlet's switching pool.",
    );
  }
  m.warnings.forEach((w) => note(w, teal));
  page("Outlet strength and switching potential");
  heading("Weighted points out of 100");
  table(
    [
      "Outlet",
      ...factors.map((f, i) => f + " / " + weights[i]),
      "Score",
      "Open",
    ],
    m.entries.map(({ name, score: s }) => [
      clip(name, 30),
      ...s.points.map(fmt),
      fmt(s.total),
      s.gap == null ? "-" : pct(s.gap, 1),
    ]),
    [96, 59, 57, 78, 55, 66, 54, 62],
  );
  heading("Monthly contribution by outlet");
  table(
    [
      "Outlet",
      "Area m²",
      "Review / 5",
      "Eligible KL",
      "Open KL",
      "Road share",
      "Method A KL",
    ],
    m.entries.map((r) => [
      clip(r.name, 30),
      fmt(r.score.area),
      r.score.rating == null ? "-" : r.score.source + " " + fmt(r.score.rating),
      fmt(r.pool == null ? null : r.pool / 12),
      fmt(
        r.pool == null || r.score.gap == null
          ? null
          : (r.pool * r.score.gap) / 12,
      ),
      r.road == null ? "-" : pct(r.road, 1),
      fmt(m.complete && !r.missing ? r.combined / 12 : null),
    ]),
    [100, 62, 81, 68, 65, 69, 82],
  );
  heading("Why this volume?");
  explanation(m).forEach((t) => note("•  " + t, undefined, 9));
  heading("Road share calculation");
  roadSteps(m).forEach((t) => note("•  " + t, undefined, 9));
}
