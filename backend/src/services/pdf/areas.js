import { distanceKm, forecast, identity } from "@field/survey";
import { types, band, highlights } from "../areas.js";
import { ink, teal, blue, white, muted, fmt, clip } from "./layout.js";
const amber = "#a35412";
function draw(l, site, outer, markers) {
  const { doc, text } = l,
    cx = 159,
    cy = l.y + 119,
    R = 105;
  for (const km of outer === 15 ? [15, 10, 5] : [50, 35, 15]) {
    const r = (R * km) / outer;
    doc
      .circle(cx, cy, r)
      .fillAndStroke(
        outer === 50 && km === 15
          ? "#eef0f3"
          : km === outer
            ? "#e6f5f2"
            : "#f4faf9",
        "#a2c8cc",
      );
    text(km + " km", cx + 3, cy - r + 3, 44, 7, muted);
  }
  text("N", cx - 3, cy - R - 11, 20, 8, ink, true);
  const rad = Math.PI / 180,
    a = site.latitude * rad;
  const used = [];
  for (const p of [{ ...site, key: "S", color: ink, km: 0 }, ...markers]) {
    const b = p.latitude * rad,
      dl = (p.longitude - site.longitude) * rad;
    const angle = Math.atan2(
      Math.sin(dl) * Math.cos(b),
      Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(dl),
    );
    const x = cx + ((R * p.km) / outer) * Math.sin(angle),
      y = cy - ((R * p.km) / outer) * Math.cos(angle);
    let u = x,
      v = y;
    for (
      let i = 1;
      i < 240 &&
      (used.some(([h, k]) => Math.hypot(h - u, k - v) < 17) ||
        Math.abs(u - cx) > 114 ||
        Math.abs(v - cy) > 111);
      i++
    ) {
      u = x + Math.cos(i * 2.4) * 5 * Math.sqrt(i);
      v = y + Math.sin(i * 2.4) * 5 * Math.sqrt(i);
    }
    if (u !== x) {
      doc.circle(x, y, 1.7).fill(p.color);
      doc.moveTo(x, y).lineTo(u, v).stroke(p.color);
    }
    used.push([u, v]);
    doc.circle(u, v, 7.7).fill(p.color);
    text(p.key, u - 8, v - 3.6, 16, 7.5, white, true, {
      align: "center",
      link:
        "https://www.google.com/maps/search/?api=1&query=" +
        Number(p.latitude) +
        "," +
        Number(p.longitude),
    });
  }
  text("S    Proposed site", 302, l.y + 14, 248, 13, ink, true);
  text(
    Number(site.latitude).toFixed(5) + ", " + Number(site.longitude).toFixed(5),
    302,
    l.y + 35,
    248,
    10,
    muted,
  );
  [
    [blue, "#    Surveyed outlet ID"],
    [teal, "D    Nearest driver by category"],
    [amber, "P    Selected future project"],
  ].forEach(([color, label], i) =>
    text(label, 302, l.y + 65 + i * 20, 255, 10, color, true),
  );
  text(
    "North up · straight-line distances. Select a marker to open its location. Leader lines point to overlapping locations." +
      (outer === 50 ? " The grey centre is the primary area." : ""),
    302,
    l.y + 135,
    245,
    10,
    muted,
    false,
    { lineGap: 3 },
  );
  l.advance(242);
}
export function areaPages(l, d, a, lookup) {
  const f = forecast(d);
  const rows = a.rows.map((r) => {
    const gps = distanceKm(d.geo, r.r.geo);
    const entered = r.r[identity[8]];
    const km = gps ?? (entered?.trim() ? Number(entered) : null);
    return {
      ...r,
      gps,
      km,
      zone: band(km),
      capture: f.entries?.[r.i]?.combined,
    };
  });
  for (const zone of ["Primary", "Secondary"]) {
    const primary = zone === "Primary",
      members = rows.filter((r) => r.zone === zone);
    const points = lookup.points.filter((p) => band(p.km) === zone);
    const drivers = Object.keys(types).map((kind, i) => {
      const hits = points.filter((p) => p.kind === kind);
      return {
        kind,
        n: hits.length,
        hit: hits.length
          ? { ...hits[0], color: teal, key: "D" + (i + 1) }
          : null,
      };
    });
    const projects = highlights(points)
      .filter((p) => p.status)
      .map((p, i) => ({ ...p, key: "P" + (i + 1), color: amber }));
    l.page(zone + " trading area   /   " + (primary ? "0–15 km" : ">15–50 km"));
    l.metrics([
      ["Surveyed outlets", members.length],
      ["Annual MS (KL)", fmt(members.reduce((v, r) => v + r.vol[0], 0))],
      ["Annual HSD (KL)", fmt(members.reduce((v, r) => v + r.vol[1], 0))],
      [
        f.complete ? "Method A KL / mo" : "Road only KL / mo",
        members.length && members.every((r) => r.capture != null)
          ? fmt(members.reduce((v, r) => v + r.capture / 12, 0))
          : "-",
      ],
    ]);
    if (d.geo)
      draw(l, d.geo, primary ? 15 : 50, [
        ...members
          .filter((r) => r.gps != null)
          .map((r) => ({
            ...r.r.geo,
            key: String(r.i + 1),
            color: blue,
            km: r.km,
          })),
        ...drivers.flatMap((r) => (r.hit ? [r.hit] : [])),
        ...projects,
      ]);
    else
      l.note(
        "Add proposed site coordinates to draw this map. Entered outlet distances are provisional.",
      );
    l.heading("Key volume drivers");
    l.table(
      [
        "Category",
        "Mapped features",
        "Nearest example",
        "Potential fuel demand",
      ],
      drivers.map(({ kind, n, hit }) => [
        kind,
        hit ? String(n) : "-",
        hit
          ? hit.key + "  " + clip(hit.name, 27) + " · " + fmt(hit.km) + " km"
          : "-",
        types[kind],
      ]),
      [100, 79, 167, 181],
    );
    if (d[zone + " Key volume drivers"])
      l.note("Field observations · " + d[zone + " Key volume drivers"], teal);
    l.heading("Future developments");
    if (projects.length)
      l.table(
        ["ID", "Selected project records", "Mapped status", "Distance"],
        projects.map((p) => [
          p.key,
          clip(p.name + (p.detail ? " / " + p.detail : ""), 55),
          p.status,
          fmt(p.km) + " km",
        ]),
        [32, 278, 130, 87],
      );
    else
      l.note(
        "No project records returned for this zone. Verify proposals with local authorities.",
      );
    if (d[zone + " Future developments"])
      l.note("Field observations · " + d[zone + " Future developments"], teal);
    l.note(
      lookup.source +
        " · © OpenStreetMap contributors (openstreetmap.org/copyright). Counts are map features. Projects may span several records. Dashes indicate missing evidence. Verify status and timing locally.",
      muted,
      8,
    );
  }
  l.page("Trading area outlet directory");
  l.note(
    "Zones use distance from the proposed site. Entered road distances provide provisional zones where GPS is missing. Only GPS points appear on maps. The overall estimate includes all eligible outlets, including those outside 50 km or without a zone.",
  );
  l.table(
    [
      "ID",
      "Zone",
      "Outlet",
      "Site km",
      "Source",
      "Annual KL",
      f.complete ? "Method A KL/mo" : "Road KL/mo",
    ],
    rows
      .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity))
      .map((r) => [
        r.i + 1,
        r.zone,
        clip(r.name),
        fmt(r.km),
        r.gps != null ? "GPS" : r.km != null ? "Entered" : "-",
        fmt(r.vol[2]),
        r.capture == null ? "-" : fmt(r.capture / 12),
      ]),
    [29, 66, 135, 55, 62, 80, 100],
  );
  return rows;
}
