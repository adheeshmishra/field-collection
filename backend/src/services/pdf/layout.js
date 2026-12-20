export const ink = "#122e49",
  teal = "#00786e",
  blue = "#3866aa",
  muted = "#52687c",
  pale = "#edf4f7",
  white = "#ffffff";
export const fmt = (n) =>
  n == null
    ? "-"
    : n.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
export const clip = (v, n = 32) =>
  String(v || "-").length > n
    ? String(v).slice(0, n - 2) + "..."
    : String(v || "-");
export function layout(doc, d, id) {
  let y = 0,
    num = 0,
    title;
  function box(x, t, w, h, c) {
    doc.rect(x, t, w, h).fill(c);
  }
  function font(size, bold) {
    return doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);
  }
  function text(v, x, t, w, size = 10, color = ink, bold = false, opts = {}) {
    font(size, bold)
      .fillColor(color)
      .text(String(v ?? "") || "-", x, t, { width: w, ...opts });
  }
  function page(name) {
    title = name;
    if (num++) doc.addPage();
    doc.outline.addItem(name);
    box(0, 0, 596, 76, ink);
    box(0, 76, 596, 3, teal);
    text(
      d.sample
        ? "FIELD COLLECTION    /    SAMPLE DATA    /    PREVIEW ONLY"
        : "FIELD COLLECTION    /    TRADING AREA SURVEY",
      34,
      15,
      480,
      9,
      "#76e7ce",
      true,
    );
    text(name, 34, 34, 527, 21, white, true);
    box(34, 800, 527, 1, "#dce6ea");
    text("Trading Area Survey     /     " + id, 34, 811, 455, 8, muted);
    text(String(num).padStart(2, "0"), 500, 809, 61, 10, teal, true, {
      align: "right",
    });
    y = 98;
  }
  function reserve(h) {
    if (y + h > 785) page(title);
  }
  function note(s, color = muted, size = 10) {
    const h = font(size, false).heightOfString(s, { width: 527, lineGap: 2 });
    reserve(h + 8);
    text(s, 34, y, 527, size, color, false, { lineGap: 2 });
    y += h + 9;
  }
  function heading(s) {
    reserve(54);
    text(s, 34, y, 527, 13, ink, true);
    y += 21;
  }
  function metrics(entries) {
    reserve(70);
    const step = 535 / entries.length;
    entries.forEach(([label, value], i) => {
      const x = 34 + step * i;
      box(x, y, step - 8, 56, i === 0 ? "#e0f5ee" : pale);
      text(label, x + 9, y + 9, step - 24, 8, muted, true);
      text(
        value,
        x + 9,
        y + 25,
        step - 24,
        String(value).length > 11 ? 11 : 16,
        i === 0 ? teal : ink,
        true,
      );
    });
    y += 71;
  }
  function table(headers, rows, widths, style) {
    const scale = 527 / widths.reduce((a, b) => a + b);
    widths = widths.map((w) => w * scale);
    function height(values, head) {
      return (
        10 +
        Math.max(
          ...values.map((v, i) =>
            font(9, head).heightOfString(String(v ?? "") || "-", {
              width: widths[i] - 10,
            }),
          ),
        )
      );
    }
    function draw(values, head, index) {
      const h = height(values, head);
      let x = 34;
      values.forEach((v, i) => {
        const cell = (!head && style?.(v, i, index)) || {};
        box(
          x,
          y,
          widths[i],
          h - 0.6,
          head ? teal : cell.bg || (index % 2 ? "#f5f8fa" : pale),
        );
        text(
          v,
          x + 5,
          y + 5,
          widths[i] - 10,
          9,
          head ? white : cell.color || ink,
          head || cell.bold,
        );
        x += widths[i];
      });
      y += h;
    }
    const start = () => draw(headers, true, -1);
    reserve(height(headers, true) + (rows.length ? height(rows[0], false) : 0));
    start();
    rows.forEach((r, i) => {
      if (y + height(r, false) > 785) {
        page(title);
        start();
      }
      draw(r, false, i);
    });
    y += 12;
  }
  function fields(label, keys, data = d) {
    table(
      [label, "Recorded value"],
      keys.map((k) => [k, data[k]]),
      [240, 287],
    );
  }
  return {
    doc,
    page,
    box,
    text,
    note,
    heading,
    metrics,
    table,
    fields,
    reserve,
    get y() {
      return y;
    },
    advance(n) {
      y += n;
    },
  };
}
