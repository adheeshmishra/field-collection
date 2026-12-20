import {
  org,
  area,
  site,
  identity,
  sales,
  location,
  facilities,
  yn,
  roles,
  times,
  vehicles,
  counts,
} from "@field/survey";

function fields(keys, values) {
  if (keys.length !== values.length) throw Error("Sample fields need updating");
  return Object.fromEntries(keys.map((k, i) => [k, String(values[i])]));
}
export function sampleSurvey(base) {
  const names = ["Orchard Fuels", "River Road Service"];
  const ros = names.map((name, i) => ({
    ...fields(identity, [
      name,
      i ? "BPCL" : "IOCL",
      "DEMO-00" + (i + 1),
      "PSU",
      i ? "CODO" : "COCO",
      i ? 19 : 31,
      i ? 180 : 255,
      i ? "After site" : "Before site",
      i ? 4.8 : 1.2,
      i ? 2.1 : 0.5,
      i ? 40 : 30,
      i ? 45 : 40,
    ]),
    ...fields(
      sales,
      i
        ? [720, 1080, 12, 22, 18, 3, 4, 6, 2, 9, 3, "Average (2)", 3.4]
        : [1320, 2040, 8, 15, 25, 5, 8, 10, 3, 16, 4.5, "Good (3)", 4.5],
    ),
    ...fields(location, [
      i ? "Plot 45, River Road" : "Plot 12, Orchard Road",
      "Sanand",
      "Sanand",
      i ? "River Road" : "Orchard Road",
      "Ahmedabad",
      "382110",
      "Gujarat",
      "India",
      "State highway",
      "SH 17",
      "Divided",
      i ? "06:00 to 22:00" : "24 hours",
      i ? 6 : 0,
      i ? 6 : 0,
      5,
      "Warehouses and workshops",
      "Mixed housing",
      "Bus depot and market",
      42000,
      i ? "Limited access from opposite lane" : "Strong commuter demand",
    ]),
    ...fields(facilities, [
      ...yn.map((k, j) =>
        j === 9 ? (i ? "No" : "Yes") : j % (i ? 3 : 7) === 2 ? "No" : "Yes",
      ),
      "Yes",
      i ? "Old" : "Fresh",
      i ? "Approach signage needs repair" : "Easy access for trucks",
    ]),
    "Population source and year":
      "Illustrative figure only. Verify against municipal records.",
    "Transport and movement patterns": i
      ? "Local bus traffic at the junction"
      : "Freight traffic at shift changes",
    "Seasonal demand": "Check harvest and festival traffic separately",
    "Field checks and evidence gaps":
      "Confirm site access and median crossings during peak hours",
    flow: { shared: i ? "65" : "85", forwardPct: i ? "35" : "70" },
    photos: [],
  }));
  return {
    ...base,
    sample: true,
    forecast: {
      direction: "Ahmedabad to Sanand",
      forward: "direct",
      reverse: "detour",
      reverseKm: "1.5",
      halfKm: "3",
      strength: "100",
    },
    ros,
    ...fields(org, ["Demo Surveyor", "West", "Gujarat", "Ahmedabad", "Sanand"]),
    [area[0]]: "Sample - Sanand corridor",
    ...fields(site, [
      "Highway",
      4.8,
      "Between two outlets on the inbound route",
      45,
      55,
      0.8,
      14,
      205,
    ]),
    /* Traffic count paused
    ...fields(roles, names),
    ...fields(times, ["08:00", "09:00", "14:00", "15:00"]),
    ...fields(
      vehicles,
      vehicles.map((_, i) =>
        i < 5 ? "Local commuters" : "Commercial and rural traffic",
      ),
    ),
    ...fields(
      counts,
      counts.map((_, k) => {
        const volume = Math.round(
          [280, 90, 145, 68, 112, 80, 24, 64, 17, 13, 8][Math.floor(k / 8)] *
            (k % 8 >= 4 ? 0.55 : 1) *
            (k % 4 >= 2 ? 0.85 : 1),
        );
        return k % 2
          ? Math.round(volume * (k % 4 === 1 ? 0.18 : 0.08))
          : volume;
      }),
    ),
    */
  };
}
