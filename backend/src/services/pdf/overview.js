import {
  area,
  org,
  identity,
  amenities,
  pct,
  roles,
  periods,
  times,
} from "@field/survey";
import { ink, muted, teal, blue, white, fmt, clip } from "./layout.js";

export function overview(l, d, a) {
  const { page, heading, table, metrics, note, box, text } = l;
  const { rows, ref, total, avg, groups, traffic } = a;
  const n = rows.length,
    leader = rows[0],
    below = rows.filter((x) => x.vol[2] < avg[2]),
    gps = rows.filter((x) => x.r.geo).length;
  const own = groups.find(
    (g) => g.company.toLowerCase() === ref.Company.trim().toLowerCase(),
  );
  page("Trading Area Survey");
  note(d[area[0]], teal, 17);
  note([d[org[0]], d[org[3]], d[org[4]], d[area[1]]].join("    /    "));
  metrics([
    ["OUTLETS", n],
    ["MS   /   KL", fmt(total[0])],
    ["HSD   /   KL", fmt(total[1])],
    ["ANNUAL KL", fmt(total[2])],
  ]);
  heading("Executive findings");
  const entries = [
    ["Reference outlet", ref[identity[0]] + "  /  " + ref[identity[2]]],
    [
      "Reference company",
      own.company +
        "  /  " +
        own.n +
        " outlets  /  " +
        fmt(own.vol[2]) +
        " KL  /  " +
        pct(own.vol[2], total[2]),
    ],
    [
      "Highest annual volume",
      total[2]
        ? clip(leader.name) +
          "  /  " +
          fmt(leader.vol[2]) +
          " KL  /  " +
          pct(leader.vol[2], total[2]) +
          (rows.filter((x) => x.rank === 1).length > 1 ? " (joint lead)" : "")
        : "All reported sales are zero",
    ],
    [
      "Average per outlet",
      fmt(avg[2]) + " KL  /  " + below.length + " of " + n + " below average",
    ],
    [
      "Field coverage",
      gps +
        " of " +
        n +
        " with GPS  /  " +
        rows.filter((x) => x.r.photos.length).length +
        " with photos",
    ],
  ];
  table(["Measure", "Survey result"], entries, [145, 382]);
  heading("Annual product mix");
  if (total[2]) {
    const split = (527 * total[0]) / total[2];
    box(34, l.y, split, 11, teal);
    box(34 + split, l.y, 527 - split, 11, blue);
    l.advance(19);
    text("MS   " + pct(total[0], total[2]), 34, l.y, 200, 10, teal, true);
    text("HSD   " + pct(total[1], total[2]), 300, l.y, 261, 10, blue, true, {
      align: "right",
    });
    l.advance(26);
  } else note("No volume to compare.");
  /* Traffic count paused
  heading("Traffic conversion");
  table(
    ["Window", "Observed outlet", "Classes", "Traffic", "Turn-ins", "Rate"],
    traffic.map(({ passing, turns, observed }, i) => {
      const j = Math.floor(i / 2);
      return [
        periods[j] +
          "   " +
          (d[times[j * 2]] || "-") +
          " to " +
          (d[times[j * 2 + 1]] || "-"),
        clip(d[roles[i % 2]], 22),
        observed + "/11",
        observed ? passing : "-",
        observed ? turns : "-",
        pct(turns, passing),
      ];
    }),
    [137, 136, 54, 66, 65, 69],
  );
  note(
    "Rate = recorded turn-ins / passing vehicles. Only paired counts are included. Check class coverage and observation windows before comparing outlets.",
  );
  */
  heading("Follow-up for the field team");
  note(
    n === 1
      ? "Survey more outlets before comparing performance. One outlet alone cannot establish a competitive benchmark."
      : below.length
        ? "Review access, hours and facilities at " +
          below.map((x) => clip(x.name, 23)).join(", ") +
          ". Their annual volume falls below the survey average."
        : "No surveyed outlet falls below average. Compare product mix and traffic capture for differences.",
    ink,
  );
  note(
    "All percentages use the outlets in this survey. Missing outlets can change shares and rankings. A dash indicates an unavailable value or an undefined ratio.",
  );
  page("Sales and market position");
  heading("Annual volume by outlet");
  note(
    "Green shows motor spirit (MS). Blue shows high-speed diesel (HSD). Bars use the same scale in KL.",
  );
  rows.forEach((x) => {
    const w = 320 / (leader.vol[2] || 1);
    text(x.rank + "   " + clip(x.name, 20), 34, l.y, 128, 9, ink, true);
    box(166, l.y, 320, 9, "#e8eef3");
    if (x.vol[0]) box(166, l.y, x.vol[0] * w, 9, teal);
    if (x.vol[1]) box(166 + x.vol[0] * w, l.y, x.vol[1] * w, 9, blue);
    text(fmt(x.vol[2]), 490, l.y, 71, 9, ink, true, { align: "right" });
    l.advance(17);
  });
  l.advance(10);
  table(
    [
      "Rank",
      "Outlet / code",
      "MS KL",
      "HSD KL",
      "Total KL",
      "MS share",
      "HSD share",
      "All sales",
    ],
    rows.map((x) => [
      x.rank,
      clip(x.name, 26) + "  /  " + clip(x.code, 14),
      ...x.vol.map(fmt),
      ...x.vol.map((v, i) => pct(v, total[i])),
    ]),
    [34, 143, 55, 55, 63, 55, 60, 62],
  );
  heading("Company comparison");
  table(
    ["Company", "Outlets", "MS KL", "HSD KL", "Total KL", "Sales share"],
    groups.map((g) => [
      g.company,
      g.n,
      ...g.vol.map(fmt),
      pct(g.vol[2], total[2]),
    ]),
    [155, 55, 75, 75, 82, 85],
  );
  note(
    "Shares use surveyed annual sales for each product. Equal combined volumes receive the same rank. Company names are grouped without regard to case.",
  );
  heading("Product performance by distance from the reference outlet");
  table(
    [
      "Band km",
      "Outlets",
      "MS avg KL",
      "HSD avg KL",
      "MS share",
      "HSD share",
      "MS index",
      "HSD index",
    ],
    a.bands
      .filter((g) => g.n)
      .map((g) => [
        g.label,
        g.n,
        ...[0, 1].map((i) => fmt(g.vol[i] / g.n)),
        ...[0, 1].map((i) => pct(g.vol[i], total[i])),
        ...[0, 1].map((i) => pct(g.vol[i] / g.n, avg[i])),
      ]),
    [60, 48, 74, 74, 66, 69, 68, 68],
  );
  note(
    "Each index compares the band average with the average for all surveyed outlets. Unknown includes outlets without a measured GPS distance.",
  );
  page("Facility comparison");
  const common = amenities.filter((k) => rows.every((x) => x.r[k] === "Yes"));
  metrics([
    ["FACILITIES CHECKED", 19],
    ["AT EVERY OUTLET", common.length],
    ["UNANSWERED", rows.reduce((s, x) => s + x.missing, 0)],
  ]);
  table(
    [
      "ID",
      "Outlet by sales rank",
      "Company",
      "Sales KL",
      "Yes / 19",
      "Coverage",
      "Missing",
    ],
    rows.map((x) => [
      x.i + 1,
      clip(x.name, 26),
      clip(x.company, 22),
      fmt(x.vol[2]),
      x.yes + "/19",
      pct(x.yes, 19),
      x.missing,
    ]),
    [29, 135, 110, 75, 55, 60, 55],
  );
  l.reserve(72);
  heading("Availability by outlet ID");
  table(
    ["Facility", ...rows.map((x) => "#" + (x.i + 1)), "Available"],
    amenities.map((k) => [
      k,
      ...rows.map((x) =>
        x.r[k] === "Yes" ? "Y" : x.r[k] === "No" ? "N" : "-",
      ),
      pct(rows.filter((x) => x.r[k] === "Yes").length, n),
    ]),
    [180, ...rows.map(() => 282 / n), 65],
    (v, i) =>
      i && i <= n
        ? v === "Y"
          ? { bg: "#d5f3e9", color: teal, bold: true }
          : v === "N"
            ? { bg: "#fbe9df", color: "#853e19" }
            : { color: muted }
        : null,
  );
  note(
    "Y = available. N = unavailable. A dash marks a missing response. Coverage counts confirmed Yes answers across 19 facilities. The sales model uses a separate five-factor score. Availability uses all surveyed outlets. Appearance is assessed separately.",
  );
  if (common.length)
    note("Confirmed at every outlet · " + common.join(", "), ink);
}
