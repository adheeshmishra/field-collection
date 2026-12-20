const root =
  "https://services-ap1.arcgis.com/iA7fZQOnjY9D67Zx/arcgis/rest/services/OSM_AS_";
const layers = [
  ["Amenities", "amenity='fuel'"],
  ["Highways", "highway in ('proposed','construction')"],
  ["Landuse", "landuse in ('construction','proposed')"],
];
function centre(geometry) {
  if (!geometry) return;
  if (Number.isFinite(geometry.x)) return { lat: geometry.y, lon: geometry.x };
  const points = (geometry.paths || geometry.rings || []).flat();
  if (!points.length) return;
  let west = 180,
    east = -180,
    south = 90,
    north = -90;
  for (const [x, y] of points) {
    west = Math.min(x, west);
    east = Math.max(x, east);
    south = Math.min(y, south);
    north = Math.max(y, north);
  }
  return { lat: (south + north) / 2, lon: (west + east) / 2 };
}
async function query([layer, where], lat, lon, radius) {
  const params = new URLSearchParams({
    where,
    f: "json",
    geometry: lon + "," + lat,
    geometryType: "esriGeometryPoint",
    inSR: 4326,
    outSR: 4326,
    distance: radius,
    units: "esriSRUnit_Meter",
    outFields: "*",
    resultRecordCount: 150,
    geometryPrecision: 6,
  });
  const response = await fetch(
    root + layer + "/FeatureServer/0/query?" + params,
    { signal: AbortSignal.timeout(8000) },
  );
  if (!response.ok) throw Error(layer);
  const data = await response.json();
  if (!Array.isArray(data.features)) throw Error(layer);
  return data.features.flatMap(({ attributes, geometry }) => {
    const point = centre(geometry);
    return point
      ? [
          {
            ...point,
            id: layer + attributes.objectid,
            type: "esri",
            tags: { ...attributes, "name:en": attributes.name_en },
          },
        ]
      : [];
  });
}
export async function asiaFallback(lat, lon, radius, wide = false) {
  const selected = wide
    ? [
        ...layers.slice(1),
        ...[
          "residential",
          "commercial",
          "retail",
          "industrial",
          "quarry",
          "railway",
          "port",
        ].map((k) => ["Landuse", "landuse='" + k + "'"]),
        [
          "Amenities",
          "amenity in ('marketplace','bus_station','ferry_terminal')",
        ],
      ]
    : layers;
  const results = await Promise.allSettled(
    selected.map((layer) => query(layer, lat, lon, radius)),
  );
  const unavailable = results.flatMap((r, i) =>
    r.status === "rejected" ? [selected[i][0]] : [],
  );
  if (unavailable.length === selected.length)
    throw Error("Mapping service unavailable");
  return { elements: results.flatMap((r) => r.value || []), unavailable };
}
