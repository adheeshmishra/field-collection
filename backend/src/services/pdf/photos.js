import { clip, ink, teal, blue, muted, pale } from "./layout.js";
function picture(l, data, x, y, h) {
  l.box(x, y, 254, h, pale);
  if (data)
    try {
      l.doc.image(data, x, y, {
        fit: [254, h],
        align: "center",
        valign: "center",
      });
      return;
    } catch {}
  l.text("Preview unavailable", x + 12, y + h / 2, 230, 10, muted, true, {
    align: "center",
  });
}
export function photographs(l, row, label, result) {
  const { page, text, note } = l;
  if (row.photos?.length) {
    page("Field photographs");
    note(clip(label, 54), teal, 12);
    row.photos.forEach((src, i) => {
      const x = 34 + (i % 2) * 272,
        y = 142 + Math.floor(i / 2) * 320;
      const captured = row.photoSources?.[i] === "camera";
      picture(l, Buffer.from(src.split(",")[1], "base64"), x, y, 242);
      text(
        captured ? "CAMERA CAPTURE" : "FILE UPLOAD",
        x,
        y + 251,
        253,
        10,
        captured ? teal : blue,
        true,
      );
      text(clip(label, 42), x, y + 268, 253, 9, ink, true);
      const date = row.photoDates?.[i];
      text(
        date ? (captured ? "Captured " : "Added ") + date : "Time unavailable",
        x,
        y + 284,
        253,
        8,
        muted,
      );
    });
  }
  if (!result) return;
  const area = result.photos.filter((p) => !p.outlet);
  const nearby = result.photos.filter((p) => p.outlet);
  if (!result.photos.length) {
    l.reserve(92);
    l.heading("Public photographs");
    note(
      clip(label, 50) +
        "   /   " +
        (result.warnings.length
          ? result.warnings.join(" ")
          : "No eligible images found within 250 m" +
            (result.checked ? " or for the nearby fuel outlets" : "") +
            "."),
    );
    return;
  }
  for (const [list, title, description] of [
    [
      area,
      "Public area photographs",
      "Wikimedia Commons images geotagged within 250 m. These may show the surrounding area rather than the surveyed property.",
    ],
    [
      nearby,
      "Nearby outlets   /   Public photos",
      "Wikimedia Commons. Map-linked files come from outlet records. Proximity matches use a fuel-related title and a geotag within 120 m. Verify the outlet identity.",
    ],
  ]) {
    for (let start = 0; start < list.length; start += 4) {
      page(title);
      note(clip(label, 55), teal, 11);
      note(description, muted, 9);
      list.slice(start, start + 4).forEach((p, j) => {
        const x = 34 + (j % 2) * 272,
          y = 168 + Math.floor(j / 2) * 300;
        picture(l, p.bytes, x, y, 172);
        text(
          p.outlet
            ? clip(p.outlet, 35) + "   /   " + p.fromCentre + " m"
            : "PUBLIC AREA   /   " + p.metres + " m from pin",
          x,
          y + 180,
          254,
          9,
          teal,
          true,
        );
        text(
          p.outlet
            ? p.linked
              ? "Map-linked image"
              : "Possible match · " + p.metres + " m from outlet"
            : "Public source · Geotagged photograph",
          x,
          y + 195,
          254,
          8,
          muted,
        );
        text(p.title, x, y + 209, 254, 8, blue, true, {
          link: p.source,
          underline: true,
          lineGap: 1,
        });
        text(p.author, x, y + 245, 254, 8, ink);
        text(
          p.license + "   /   Wikimedia Commons",
          x,
          y + 277,
          254,
          8,
          blue,
          true,
          { link: p.licenseUrl || p.source, underline: true },
        );
      });
      text(
        clip(
          result.warnings.join(" ") ||
            "Select the image title for the original file and attribution. Public images are separate from field evidence.",
          117,
        ),
        34,
        780,
        527,
        8,
        muted,
      );
    }
  }
}
