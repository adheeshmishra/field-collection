import { areaPages } from "./pdf/areas.js";
import { areaLookup } from "./areas.js";
import { forecastPage } from "./pdf/forecast.js";
import { photographs } from "./pdf/photos.js";
import { publicPhotos } from "./commons.js";
import PDF from "pdfkit";
import {
  org,
  area,
  site,
  identity,
  sales,
  contextFields,
  location,
  facilities,
  vehicles,
  periods,
  roles,
  times,
  gpsFields,
  analyse,
  pct,
} from "@field/survey";
import { layout, fmt, teal, ink, clip } from "./pdf/layout.js";
import { overview } from "./pdf/overview.js";
import { geography, context } from "./pdf/geography.js";

export async function generateReport(d, id) {
  const doc = new PDF({
    size: "A4",
    margin: 0,
    info: {
      Title: "Trading Area Survey - " + d[area[0]],
      Author: "Field Collection",
    },
  });
  const chunks = [];
  doc.on("data", (b) => chunks.push(b));
  const done = new Promise((resolve, reject) => {
    doc.on("end", resolve);
    doc.on("error", reject);
  });
  const [images, lookup] = await Promise.all([publicPhotos(d), areaLookup(d)]);
  const l = layout(doc, d, id);
  const { page, heading, fields, table, note, text, metrics } = l;
  const a = analyse(d);
  overview(l, d, a);
  forecastPage(l, d);
  page("Proposed site");
  fields("Survey details", [...org, ...area]);
  fields("Site assessment", site);
  const gps = gpsFields(d.geo);
  fields("Proposed location", Object.keys(gps), gps);
  if (d.nearby) {
    page("Proposed site surroundings");
    context(l, d, images.get(d));
  }
  photographs(l, d, "Proposed site · " + d[area[0]], images.get(d));
  const ordered = areaPages(l, d, a, lookup);
  geography(l, d, a);
  for (const { i, zone } of ordered) {
    const r = d.ros[i];
    const x = a.rows.find((x) => x.r === r);
    const name = zone + "  /  Outlet " + (i + 1) + "   /   " + clip(x.name, 25);
    page(name);
    note(
      x.company +
        "   /   " +
        x.code +
        (r === a.ref ? "   /   Reference outlet" : ""),
      teal,
      12,
    );
    metrics([
      ["SALES RANK", "#" + x.rank],
      ["ANNUAL KL", fmt(x.vol[2])],
      ["MS MIX", pct(x.vol[0], x.vol[2])],
      ["HSD MIX", pct(x.vol[1], x.vol[2])],
    ]);
    table(
      [
        "Product",
        "Outlet KL",
        "Survey KL",
        "Average KL",
        "Share",
        "Index",
        "Position",
      ],
      ["MS", "HSD", "Combined"].map((k, j) => {
        const v = x.vol[j],
          mean = a.avg[j];
        return [
          k,
          fmt(v),
          fmt(a.total[j]),
          fmt(mean),
          pct(v, a.total[j]),
          pct(v, mean),
          !mean
            ? "-"
            : Math.abs(v - mean) < 1e-8
              ? "At average"
              : v > mean
                ? "Above average"
                : "Below average",
        ];
      }),
      [72, 72, 72, 75, 61, 61, 114],
    );
    note(
      "Index = outlet sales divided by the average per surveyed outlet. An index of 100% equals the average.",
    );
    fields("Outlet profile", identity, r);
    table(
      ["Sales and operations", "Value", "Operations", "Value"],
      [
        [2, 5],
        [3, 6],
        [4, 7],
        [8, 9],
        [10, 12],
        [11, null],
      ].map(([j, k]) => [
        sales[j],
        r[sales[j]],
        k === null ? "Total nozzles" : sales[k],
        k === null
          ? r[sales[6]] && r[sales[7]]
            ? +r[sales[6]] + +r[sales[7]]
            : "-"
          : r[sales[k]],
      ]),
      [176, 98, 158, 95],
    );
    note(
      "The surveyor enters the Google rating manually. Ratings use a five-point scale.",
    );
    page("Location   /   Outlet " + (i + 1));
    note(x.name + "   /   " + x.code, teal, 12);
    const coords = gpsFields(r.geo);
    fields("Outlet coordinates", Object.keys(coords), coords);
    table(
      ["Location", "Value", "Catchment", "Value"],
      Array.from({ length: 10 }, (_, j) => [
        location[j],
        r[location[j]],
        location[j + 10],
        r[location[j + 10]],
      ]),
      [104, 138, 135, 150],
    );
    note(
      "Population and demand drivers are field entries. Verify the population source, road access and seasonal activity before estimating demand.",
    );
    const entered = contextFields.filter((k) => r[k]?.trim());
    if (entered.length || r.nearby) {
      if (r.nearby || entered.length > 5) {
        page("Catchment   /   Outlet " + (i + 1));
        note(x.name + "   /   " + x.code, teal, 12);
      }
      if (entered.length) fields("Field evidence", entered, r);
      context(l, r, images.get(r));
    }
    page("Site assessment   /   Outlet " + (i + 1));
    note(x.name + "   /   " + x.code, teal, 12);
    fields("Amenities and operations", facilities, r);
    photographs(
      l,
      r,
      "Outlet " + (i + 1) + " · " + x.name + " · " + x.code,
      images.get(r),
    );
  }
  /* Traffic count paused
  page("Traffic and turn-in counts");
  note(
    "Top outlet   /   " +
      (d[roles[0]] || "-") +
      "     •     Poor outlet   /   " +
      (d[roles[1]] || "-"),
  );
  periods.forEach((period, j) => {
    heading(
      period +
        " hours   /   " +
        (d[times[2 * j]] || "-") +
        " to " +
        (d[times[2 * j + 1]] || "-"),
    );
    const totals = a.traffic.slice(2 * j, 2 * j + 2);
    table(
      [
        "Vehicle",
        "Top traffic",
        "Top turn-ins",
        "Poor traffic",
        "Poor turn-ins",
      ],
      [
        ...vehicles.map((v, i) => [
          v,
          ...[0, 1, 2, 3].map((k) => d[i + "-" + (4 * j + k)]),
        ]),
        [
          "Recorded total",
          ...totals.flatMap((t) =>
            t.observed ? [t.passing, t.turns] : ["-", "-"],
          ),
        ],
      ],
      [173, 80, 95, 86, 93],
    );
  });
  fields("Vehicle remarks", vehicles);
  */
  page("Verification");
  l.reserve(240);
  heading(d.sample ? "Preview only" : "Surveyor declaration");
  note(
    d.sample
      ? "Sample report only. No field visit or signature is certified."
      : "I visited the recorded outlets and verified the information in this survey.",
    ink,
    11,
  );
  note(
    [d[org[0]], d[area[1]], d[org[4]], d.ros.length + " outlets"].join(
      "    /    ",
    ),
  );
  if (!d.sample)
    doc.image(Buffer.from(d.signature.split(",")[1], "base64"), 34, l.y, {
      fit: [360, 125],
    });
  doc.end();
  await done;
  return Buffer.concat(chunks);
}
