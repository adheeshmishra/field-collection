import { identity, sales, amenities, vehicles } from "./index.js";

export function distanceKm(a, b) {
  if (!a || !b) return null;
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + "%" : "-");
const sum = (rows) =>
  [0, 1, 2].map((i) => rows.reduce((n, r) => n + r.vol[i], 0));
export function analyse(d) {
  const ref = d.ros[d.referenceIndex] || d.ros[0];
  const rows = d.ros
    .map((r, i) => {
      const ms = +r[sales[0]] || 0,
        hsd = +r[sales[1]] || 0;
      const km = distanceKm(ref.geo, r.geo);
      return {
        r,
        i,
        name: r[identity[0]],
        code: r[identity[2]],
        company: r.Company?.trim() || "-",
        vol: [ms, hsd, ms + hsd],
        km,
        yes: amenities.filter((k) => r[k] === "Yes").length,
        missing: amenities.filter((k) => !r[k]).length,
      };
    })
    .sort((a, b) => b.vol[2] - a.vol[2]);
  const total = sum(rows),
    avg = total.map((n) => n / rows.length);
  const companies = new Map();
  for (const row of rows) {
    const key = row.company.toLowerCase();
    if (!companies.has(key)) companies.set(key, []);
    companies.get(key).push(row);
    row.rank = 1 + rows.filter((x) => x.vol[2] > row.vol[2]).length;
  }
  const groups = [...companies.values()]
    .map((rs) => ({ company: rs[0].company, n: rs.length, vol: sum(rs) }))
    .sort((a, b) => b.vol[2] - a.vol[2]);
  const bands = ["0-2", ">2-4", ">4-6", ">6-8", ">8-10", ">10", "Unknown"].map(
    (label, j) => {
      const members = rows.filter(
        (x) =>
          (x.km === null
            ? 6
            : Math.min(5, Math.max(0, Math.ceil(x.km / 2) - 1))) === j,
      );
      return {
        label,
        n: members.length,
        vol: sum(members),
        own: members.filter(
          (x) => x.company.toLowerCase() === ref.Company?.trim().toLowerCase(),
        ).length,
      };
    },
  );
  const traffic = [0, 2, 4, 6].map((j) => {
    let passing = 0,
      turns = 0,
      observed = 0;
    vehicles.forEach((_, i) => {
      const a = d[i + "-" + j],
        b = d[i + "-" + (j + 1)];
      if (a?.trim() && b?.trim()) {
        passing += +a;
        turns += +b;
        observed++;
      }
    });
    return { passing, turns, observed };
  });
  return { rows, ref, total, avg, groups, bands, traffic };
}
