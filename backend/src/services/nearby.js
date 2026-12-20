import { asiaFallback } from "./asia.js";
const providers = process.env.OVERPASS_URL
  ? [process.env.OVERPASS_URL]
  : [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.private.coffee/api/interpreter",
    ];
const cache = new Map();
const pending = new Map();
function distance(a, b, c, d) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((c - a) * rad) / 2) ** 2 +
    Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(Math.min(1, h))));
}
export function places(elements, lat, lon, radius) {
  const groups = { outlets: [], developments: [] };
  for (const item of elements) {
    const point = item.center || item,
      t = item.tags || {};
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon)) continue;
    const metres = distance(lat, lon, point.lat, point.lon);
    if (metres > radius) continue;
    const stage = ["construction", "proposed", "planned"].find(
      (s) =>
        (t[s] && t[s] !== "no") ||
        Object.values(t).includes(s) ||
        Object.keys(t).some((k) => k.startsWith(s + ":") && t[k] !== "no"),
    );
    const fuel = t.amenity === "fuel";
    if (!stage && !fuel) continue;
    const category = [
      "highway",
      "railway",
      "building",
      "landuse",
      "amenity",
    ].find((k) => (t[k] === stage && stage) || t[stage + ":" + k]);
    const type =
      fuel || t[stage + ":amenity"] === "fuel"
        ? "Fuel outlet"
        : {
            highway: "Road",
            railway: "Railway",
            building: "Building",
            landuse: "Development",
          }[category] || "Project";
    const detail = t[stage + ":" + category] || t[stage];
    const label =
      detail && detail !== "yes"
        ? type + " · " + detail.replaceAll("_", " ")
        : type;
    const name =
      t.name || t["name:en"] || t.brand || t.operator || t.ref || label;
    const status =
      stage === "construction"
        ? "Under construction"
        : stage
          ? "Proposed"
          : "Fuel outlet";
    groups[stage ? "developments" : "outlets"].push({
      name,
      latitude: point.lat,
      longitude: point.lon,
      commons: [t.wikimedia_commons, t.image].find(
        (v) => typeof v === "string" && /^File:.+\.jpe?g$/i.test(v),
      ),
      status,
      detail: name === label ? "" : label,
      metres,
      url:
        item.type === "esri"
          ? "https://www.openstreetmap.org/?mlat=" +
            point.lat +
            "&mlon=" +
            point.lon +
            "#map=18/" +
            point.lat +
            "/" +
            point.lon
          : "https://www.openstreetmap.org/" + item.type + "/" + item.id,
    });
  }
  for (const group of Object.values(groups))
    group.sort((a, b) => a.metres - b.metres);
  return groups;
}
async function request(lat, lon, radius) {
  // Use the provider's spatial index, then apply the exact circle in places().
  const dy = radius / 110000;
  const dx = dy / Math.cos((lat * Math.PI) / 180);
  const bbox =
    "(" +
    [
      Math.max(-90, lat - dy),
      Math.max(-180, lon - dx),
      Math.min(90, lat + dy),
      Math.min(180, lon + dx),
    ]
      .map((n) => n.toFixed(6))
      .join(",") +
    ")";
  const filters = [
    '["amenity"="fuel"]',
    ...["highway", "railway", "landuse", "building", "amenity"].map(
      (k) => '["' + k + '"~"^(construction|proposed|planned)$"]',
    ),
    ...["construction", "proposed", "planned"].map(
      (k) => '["' + k + '"]["' + k + '"!="no"]',
    ),
    '["proposed:amenity"="fuel"]',
    '["construction:amenity"="fuel"]',
  ];
  const data =
    "[out:json][timeout:8];(" +
    filters.map((f) => "nwr" + f + bbox + ";").join("") +
    ");out center qt;";
  for (const endpoint of providers) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "User-Agent": "FieldCollection/1.0 (survey mapping)" },
        body: new URLSearchParams({ data }),
        signal: AbortSignal.timeout(9000),
      });
      if (!response.ok) continue;
      const json = await response.json();
      if (json.remark || !Array.isArray(json.elements)) continue;
      return {
        ...places(json.elements, lat, lon, radius),
        asOf: json.osm3s?.timestamp_osm_base || new Date().toISOString(),
      };
    } catch {
      continue;
    }
  }
  if (
    !process.env.OVERPASS_URL &&
    lat >= 6 &&
    lat <= 38 &&
    lon >= 68 &&
    lon <= 98
  ) {
    const { elements, unavailable } = await asiaFallback(lat, lon, radius);
    return {
      ...places(elements, lat, lon, radius),
      source: "Esri Asia",
      unavailable,
      asOf: new Date().toISOString(),
    };
  }
  throw Error("Mapping service unavailable");
}
export async function nearby(lat, lon, radius) {
  const key = [lat, lon, radius].join(",");
  const hit = cache.get(key);
  if (hit?.expires > Date.now()) return hit.data;
  if (pending.has(key)) return pending.get(key);
  const task = request(lat, lon, radius)
    .then((data) => {
      if (cache.size >= 50) cache.delete(cache.keys().next().value);
      cache.set(key, { data, expires: Date.now() + 600000 });
      return data;
    })
    .finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}
