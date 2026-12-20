import { areaLookup, highlights } from "../services/areas.js";
import { nearby } from "../services/nearby.js";
export default async function lookup(req, res) {
  const { latitude, longitude, radius } = req.body || {};
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 ||
    ![1000, 2000, 5000, 50000].includes(radius)
  )
    return res.status(400).json({ error: "Check the coordinates and radius." });
  try {
    if (radius === 50000) {
      const { points, source } = await areaLookup({
        includeArea: true,
        geo: { latitude, longitude },
      });
      return res
        .set("Cache-Control", "no-store")
        .json({ source, points: highlights(points) });
    }

    res
      .set("Cache-Control", "no-store")
      .json(await nearby(+latitude.toFixed(4), +longitude.toFixed(4), radius));
  } catch {
    res.status(503).json({
      error:
        "Map services are unavailable. Try again later or use a smaller radius.",
    });
  }
}
