export { score, factors, weights, roadSteps, explanation } from "./score.js";
import { forecastIssue } from "./forecast.js";
export { forecast, directions, accessLabels, defaults } from "./forecast.js";
export const org = [
  "Surveyor name",
  "Region",
  "State / Operating group",
  "Division",
  "TSM territory name",
];
export const area = ["Trading area name", "Survey date & time"];
export const site = [
  "Location type",
  "TA length to farthest RO (km)",
  "Position relative to competition in natural traffic flow",
  "Frontage (m)",
  "Depth (m)",
  "Distance to demand drivers (km)",
  "District network share (%)",
  "District TPO (KL)",
];
export const identity = [
  "Retail outlet name",
  "Company",
  "RO / CMS code",
  "Company sector",
  "RO type",
  "Company district network share (%)",
  "Company district TPO (KL)",
  "Placement in natural traffic vs proposed site",
  "Distance from proposed site (km)",
  site[5],
  site[3],
  site[4],
];
export const sales = [
  "Annual MS (KL)",
  "Annual HSD (KL)",
  "Captive consumption (% HSD)",
  "Credit sales (% HSD)",
  "Fleet sales (% HSD)",
  "Dispensing units",
  "MS nozzles",
  "HSD nozzles",
  "Shifts per day (8 hours)",
  "Total manpower",
  "CSS rating (0–5)",
  "Market reputation",
  "Google rating (0–5)",
];
export const location = [
  "Address",
  "Village / locality",
  "Taluka / tehsil",
  "Road name",
  "District",
  "PIN code",
  "State",
  "Nation",
  "Road type",
  "Road number",
  "Carriageway",
  "Working hours",
  "Distance from TA reference (km)",
  "Distance from retail price reference (km)",
  "Analysis radius (km)",
  "Commercial & industrial",
  "Residential catchment",
  "Major hubs & facilities",
  "Population",
  "Area assessment",
];
export const yn =
  "Good visibility & accessibility|Canopy|Paved driveway|Air / nitrogen available|Air / nitrogen manned|Special offers|Parking space|Automation|NFR (ATM, Convenio, lube change)|retail price reference|EV facility|CNG|Free air|Nitrogen|Drinking water|Male toilet|Female toilet|High mast|Hoarding|Paved entry and exit|Gantry|Convenience store|Digital totem|Totem|Staff in uniform|Fleet programme|Lube display".split(
    "|",
  );
export const facilities = [
  ...yn,
  "Credit available",
  "RO appearance",
  "Additional observations",
];
export const outlet = [...identity, ...sales, ...location, ...facilities];
export const vehicles = [
  "MS · 2-wheeler",
  "MS · Petrol 3-wheeler",
  "MS · Petrol 4-wheeler",
  "HSD · Diesel 3-wheeler",
  "HSD · Diesel car / SUV",
  "HSD · LCV under 7.5 t",
  "HSD · Light bus",
  "HSD · M&HCV over 7.5 t",
  "HSD · Medium / heavy bus",
  "HSD · Tractors",
  "HSD · Off-road",
];
export const periods = ["Peak", "Non-peak"],
  roles = ["Top performing RO", "Poor performing RO"];
export const times = periods.flatMap((p) => [p + " from", p + " to"]);
export const counts = vehicles.flatMap((_, i) =>
  Array.from({ length: 8 }, (_, j) => i + "-" + j),
);
export const required = [
  ...org,
  area[0],
  site[0],
  ...identity.slice(0, 3),
  ...sales.slice(0, 2),
];
export const options = {
  "Credit available": ["Yes", "No"],
  Region: ["North", "South", "East", "West", "Central", "North East", "Other"],
  [site[0]]: ["City", "Highway", "Others"],
  "Company sector": ["PSU", "Private"],
  "RO type": ["COCO", "CODO", "A site", "DODO", "B site", "P-CODO", "Other"],
  "Market reputation": ["Good (3)", "Average (2)", "Poor (0)"],
  "RO appearance": ["Fresh", "Old"],
  ...Object.fromEntries(yn.map((k) => [k, ["Yes", "No"]])),
};
export const numeric = (k) =>
  counts.includes(k) ||
  /\((km|m|KL|%.*|0–5)\)|units|nozzles|Shifts|manpower|Population/.test(k);
export const max = (k) =>
  k.includes("%")
    ? 100
    : k.includes("rating")
      ? 5
      : k.includes("Shifts")
        ? 3
        : 999999999;
export const integer = (k) =>
  counts.includes(k) || /units|nozzles|Shifts|manpower|Population/.test(k);
export function issue(d) {
  if (!Array.isArray(d.ros) || !d.ros.length || d.ros.length > 10)
    return "Enter 1 to 10 outlets";
  if (
    d.referenceIndex != null &&
    (!Number.isInteger(d.referenceIndex) || !d.ros[d.referenceIndex])
  )
    return "Select a valid reference outlet";
  if (d.sample != null && typeof d.sample !== "boolean")
    return "Invalid survey type";
  const forecastError = forecastIssue(d);
  if (forecastError) return forecastError;
  const codes = new Set();
  for (const [i, row] of [d, ...d.ros].entries()) {
    const prefix = i ? "Outlet " + i + " · " : "";
    if (geoIssue(row.geo)) return prefix + geoIssue(row.geo);
    for (const k of i ? outlet : [...org, ...area, ...site]) {
      const v = row[k];
      if (!v?.trim()) {
        if (required.includes(k)) return prefix + "Enter " + k;
        continue;
      }
      if (
        numeric(k) &&
        (!(v >= 0 && v <= max(k)) || (integer(k) && !Number.isInteger(+v)))
      )
        return prefix + "Check " + (counts.includes(k) ? "traffic counts" : k);
    }
    if (i) {
      const code = row[identity[2]].trim().toLowerCase();
      if (codes.has(code)) return "Duplicate outlet code " + code;
      codes.add(code);
    }
    if (i || row.photos !== undefined) {
      if (
        !Array.isArray(row.photos) ||
        row.photos.length > 4 ||
        row.photos.some(
          (p) =>
            typeof p !== "string" || !p.startsWith("data:image/jpeg;base64,"),
        )
      )
        return prefix + "Check photos";
      if (
        row.photoSources &&
        (!Array.isArray(row.photoSources) ||
          row.photoSources.length !== row.photos.length ||
          row.photoSources.some((v) => !["upload", "camera"].includes(v)))
      )
        return prefix + "Check photo sources";
    }
  }
  /* Traffic count paused
  for (let k = 0; k < counts.length; k += 2) {
    const a = d[counts[k]],
      b = d[counts[k + 1]];
    if (!!a !== !!b || +b > +a)
      return (
        vehicles[Math.floor(k / 8)] +
        " · Enter both counts with turn-ins no higher than traffic"
      );
    if (
      a &&
      (!d[times[Math.floor((k % 8) / 4) * 2]] ||
        !d[times[Math.floor((k % 8) / 4) * 2 + 1]])
    )
      return "Enter observation times";
  }
  */
  if (d.sample === true)
    return d.geo
      ? undefined
      : "Enter the proposed site latitude and longitude or capture GPS.";
  if (!d.signature?.startsWith("data:image/png;base64,"))
    return "Sign the survey before submitting";
}
export function summary(ros) {
  const totals = [0, 1].map((i) =>
    ros.reduce((n, r) => n + Number(r[sales[i]] || 0), 0),
  );
  totals.push(totals[0] + totals[1]);
  return [
    ["Outlet", "MS (KL)", "HSD (KL)", "Total (KL)", "Share", "vs avg."],
    ...ros.map((r, i) => {
      const a = +r[sales[0]] || 0,
        b = +r[sales[1]] || 0;
      return [
        r[identity[0]] || "RO " + (i + 1),
        a,
        b,
        (a + b).toFixed(2),
        ...[1, ros.length].map((m) =>
          totals[2] ? (((a + b) * 100 * m) / totals[2]).toFixed(1) + "%" : "-",
        ),
      ];
    }),
    ["Total", ...totals.map((n) => n.toFixed(2))],
    ["Average", ...totals.map((n) => (n / ros.length).toFixed(2))],
  ];
}

export const maxBytes = 4300000;
export function geoIssue(geo) {
  if (!geo) return;
  for (const [key, limit] of [
    ["latitude", 90],
    ["longitude", 180],
  ]) {
    const value = geo[key];
    if (
      value == null ||
      !String(value).trim() ||
      !Number.isFinite(Number(value)) ||
      Math.abs(Number(value)) > limit
    )
      return "Enter a valid " + key + " between -" + limit + " and " + limit;
  }
  if (
    geo.accuracy != null &&
    (!Number.isFinite(geo.accuracy) || geo.accuracy < 0)
  )
    return "Invalid GPS accuracy";
  if (
    geo.source === "device" &&
    (!geo.capturedAt || !Number.isFinite(Date.parse(geo.capturedAt)))
  )
    return "Invalid GPS timestamp";
}
export function gpsFields(geo) {
  if (!geo) return { "GPS coordinates": "Not recorded" };
  return {
    Latitude: geo.latitude,
    Longitude: geo.longitude,
    "Location source":
      geo.source === "device"
        ? "Device GPS"
        : geo.source === "map"
          ? "Mapped point"
          : "Manual entry",
    "Accuracy (m)": geo.accuracy,
    "GPS captured (UTC)": geo.capturedAt,
  };
}
export const amenities = [...yn.slice(10), yn[2], yn[1]];
export { analyse, pct, distanceKm } from "./analytics.js";

export const contextFields = [
  "Population source and year",
  "Industrial and logistics activity",
  "Markets and retail destinations",
  "Major roads and connectivity",
  "Nearby settlements",
  "Transport and movement patterns",
  "Schools, hospitals and institutions",
  "Hospitality and visitor activity",
  "Community and religious destinations",
  "Agriculture, farmland and crops",
  "Seasonal demand",
  "Field checks and evidence gaps",
];
