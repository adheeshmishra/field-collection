import { identity, yn, pct, distanceKm } from "@field/survey";
import { ink, muted, teal, blue, white, clip, fmt } from "./layout.js";
function mapLink(g) {
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    Number(g.latitude) +
    "," +
    Number(g.longitude)
  );
}
export function geography(l, d, a) {
  const { ref, bands, rows, avg, total } = a;
  const { page, note, heading, table, text, doc } = l;
  l.reserve(170);
  heading("Reference outlet directory");
  note(
    "GPS distances here use the reference outlet " +
      ref[identity[0]] +
      ". Trading area maps use the proposed site.",
  );
  heading("Outlet directory and price references");
  table(
    ["ID", "Outlet", "Price ref.", "GPS km", "Price ref. km", "Company"],
    rows.map((x) => [
      x.i + 1,
      clip(x.name, 23),
      x.r[yn[9]],
      fmt(x.km),
      x.r["Distance from retail price reference (km)"],
      clip(x.company, 30),
    ]),
    [30, 123, 56, 54, 75, 189],
  );
  // Coordinate links are printed separately so long names cannot displace the annotations.
  if (d.geo || rows.some((x) => x.r.geo)) {
    heading("Open coordinates in Google Maps");
    for (const [label, g] of [
      ["Proposed site", d.geo],
      ...rows.map((x) => ["#" + (x.i + 1) + "  " + clip(x.name), x.r.geo]),
    ]) {
      if (!g) continue;
      l.reserve(18);
      text(label, 34, l.y, 265, 9, ink, true);
      text(
        Number(g.latitude).toFixed(6) + ", " + Number(g.longitude).toFixed(6),
        300,
        l.y,
        260,
        9,
        teal,
        true,
        { underline: true, link: mapLink(g) },
      );
      l.advance(17);
    }
  }
}
export function context(l, row, images) {
  const s = row.nearby;
  if (
    !s ||
    !row.geo ||
    s.latitude !== row.geo.latitude ||
    s.longitude !== row.geo.longitude
  )
    return;
  l.heading("Nearby activity within " + s.radius / 1000 + " km");
  l.note(
    "© OpenStreetMap contributors   /   " +
      s.source +
      "   /   " +
      s.asOf.slice(0, 10) +
      "   /   " +
      s.outletCount +
      " fuel points and " +
      s.projectCount +
      " developments returned.",
  );
  const entries = [...s.outlets, ...s.developments];
  if (entries.length)
    l.table(
      ["Mapped features", "Status", "Distance", "Public photo"],
      entries.map((v, i) => {
        const match = images?.photos.find((p) => p.outletIndex === i);
        const status =
          i >= s.outlets.length
            ? "-"
            : !images
              ? "Not requested"
              : match
                ? match.linked
                  ? "Map linked"
                  : "Possible match"
                : !Number.isFinite(v.latitude)
                  ? "Refresh search"
                  : images.warnings.length
                    ? "Check incomplete"
                    : "No match";
        return [v.name, v.status, v.metres + " m", status];
      }),
      [218, 121, 76, 112],
    );
  l.note(
    "Up to five nearest developments. Photo coverage depends on public licensing and geotags. Coverage may be incomplete. Check proposals and operating status locally." +
      (s.unavailable?.length
        ? " Unavailable layers: " + s.unavailable.join(", ")
        : ""),
  );
  l.reserve(21);
  l.text("OpenStreetMap data licence", 34, l.y, 260, 9, teal, false, {
    link: "https://www.openstreetmap.org/copyright",
    underline: true,
  });
  l.advance(21);
}
