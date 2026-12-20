import { distanceKm } from "@field/survey";
import { places } from "./nearby.js";
import { asiaFallback } from "./asia.js";
export const types = {
  Residential: "Local commuting and two-wheelers",
  Commercial: "Shopping, deliveries and taxis",
  "Ports & terminals": "Container haulage and port traffic",
  "Mining & quarries": "Tippers and heavy equipment",
  Industrial: "Factory shifts and freight",
  "Transport & logistics": "Buses, trucks and distribution",
};
function category(t) {
  if (
    t.harbour === "yes" ||
    t.industrial === "port" ||
    t.landuse === "port" ||
    t["seamark:type"] === "harbour" ||
    t.port === "yes"
  )
    return "Ports & terminals";
  if (
    t.landuse === "quarry" ||
    t.industrial === "mine" ||
    ["mineshaft", "adit"].includes(t.man_made)
  )
    return "Mining & quarries";
  if (
    ["warehouse", "logistics", "depot"].includes(t.industrial) ||
    ["bus_station", "ferry_terminal"].includes(t.amenity) ||
    t.landuse === "railway" ||
    t.aeroway === "aerodrome"
  )
    return "Transport & logistics";
  if (t.landuse === "industrial" || t.man_made === "works") return "Industrial";
  if (
    ["retail", "commercial"].includes(t.landuse) ||
    t.amenity === "marketplace" ||
    t.shop === "mall"
  )
    return "Commercial";
  if (
    t.landuse === "residential" ||
    ["city", "town", "village", "suburb"].includes(t.place)
  )
    return "Residential";
}
export function band(km) {
  return !Number.isFinite(km)
    ? "Unknown"
    : km <= 15
      ? "Primary"
      : km <= 50
        ? "Secondary"
        : "Outside";
}
export function classify(elements, site) {
  const { developments } = places(
    elements,
    +site.latitude,
    +site.longitude,
    50000,
  );
  const projects = new Set(developments.map((p) => p.url));
  const drivers = [];
  for (const e of elements) {
    const t = e.tags || {},
      pt = e.center || e,
      kind = category(t);
    if (!kind || !Number.isFinite(pt.lat) || !Number.isFinite(pt.lon)) continue;
    if (
      projects.has("https://www.openstreetmap.org/" + e.type + "/" + e.id) ||
      ["construction", "proposed", "planned"].some(
        (k) => (t[k] && t[k] !== "no") || Object.values(t).includes(k),
      )
    )
      continue;
    drivers.push({
      kind,
      name: t.name || t["name:en"] || t.operator || t.ref || "Unnamed feature",
      latitude: pt.lat,
      longitude: pt.lon,
    });
  }
  return [...drivers, ...developments]
    .map((p) => ({ ...p, km: distanceKm(site, p) }))
    .filter((p) => p.km <= 50)
    .sort((a, b) => a.km - b.km);
}
const filters = [
  '["place"~"^(town|city|village|suburb)$"]',
  '["landuse"~"^(residential|commercial|industrial|retail|railway|port)$"]["name"]',
  '["landuse"="quarry"]',
  '["industrial"~"^(mine|port|warehouse|logistics|depot)$"]',
  '["harbour"="yes"]',
  '["seamark:type"="harbour"]',
  '["man_made"~"^(mineshaft|adit|works)$"]',
  '["amenity"~"^(marketplace|bus_station|ferry_terminal)$"]',
  '["shop"="mall"]',
  '["aeroway"="aerodrome"]',
  ...["landuse", "highway", "railway", "amenity", "building"].map(
    (k) => '["' + k + '"~"^(construction|proposed|planned)$"]',
  ),
  '["proposed:amenity"="fuel"]',
  '["construction:amenity"="fuel"]',
];
async function search(d) {
  if (!d.geo || !d.includeArea)
    return {
      points: [],
      source: d.geo ? "Public lookup disabled" : "Site GPS needed",
    };
  const lat = +Number(d.geo.latitude).toFixed(4),
    lon = +Number(d.geo.longitude).toFixed(4);
  const bbox =
    "(" +
    [
      Math.max(-90, lat - 0.46),
      Math.max(
        -180,
        lon -
          0.46 /
            Math.max(0.001, Math.cos(((Math.abs(lat) + 0.46) * Math.PI) / 180)),
      ),
      Math.min(90, lat + 0.46),
      Math.min(
        180,
        lon +
          0.46 /
            Math.max(0.001, Math.cos(((Math.abs(lat) + 0.46) * Math.PI) / 180)),
      ),
    ].join(",") +
    ")";
  const data =
    "[out:json][timeout:14];(" +
    filters.map((f) => "nwr" + f + bbox + ";").join("") +
    ");out center qt;";
  try {
    const res = await fetch(
      process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter",
      {
        method: "POST",
        body: new URLSearchParams({ data }),
        signal: AbortSignal.timeout(15500),
      },
    );
    if (!res.ok) throw Error();
    const json = await res.json();
    if (json.remark || !Array.isArray(json.elements)) throw Error();
    return {
      source:
        "OpenStreetMap via Overpass · " +
        (json.osm3s?.timestamp_osm_base || new Date().toISOString()).slice(
          0,
          10,
        ),
      points: classify(json.elements, d.geo),
    };
  } catch {
    if (
      !process.env.OVERPASS_URL &&
      lat >= 6 &&
      lat <= 38 &&
      lon >= 68 &&
      lon <= 98
    ) {
      try {
        const { elements, unavailable } = await asiaFallback(
          lat,
          lon,
          50000,
          true,
        );
        return {
          source:
            "OpenStreetMap via Esri Asia · limited sample, up to 150 features per query" +
            (unavailable.length ? " · partial outage" : ""),
          points: classify(elements, d.geo),
        };
      } catch {}
    }
    return {
      source: "Map search unavailable · retry or verify locally",
      points: [],
    };
  }
}

const recent = new Map();
export async function areaLookup(d) {
  if (!d.geo || !d.includeArea) return search(d);
  const key = [+d.geo.latitude, +d.geo.longitude].join(",");
  const hit = recent.get(key);
  if (hit?.expires > Date.now()) return hit.task;
  if (recent.size >= 8) recent.delete(recent.keys().next().value);
  const task = search(d).then((result) => {
    if (!result.points.length) recent.delete(key);
    return result;
  });
  recent.set(key, { task, expires: Date.now() + 600000 });
  return task;
}
export function highlights(points) {
  const result = [];
  for (const zone of ["Primary", "Secondary"]) {
    const bandPoints = points.filter((p) => band(p.km) === zone);
    const projects = new Set();
    for (const p of bandPoints) {
      if (p.status) {
        const id = p.status + p.name + p.detail;
        if (projects.has(id) || projects.size >= 4) continue;
        projects.add(id);
        result.push(p);
      } else if (!result.some((x) => x.kind === p.kind && band(x.km) === zone))
        result.push(p);
    }
  }
  return result;
}
