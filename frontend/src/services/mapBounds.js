import L from "leaflet";

// LatLng.toBounds takes the full width in metres and works before layers mount.
export function zoneBounds(center, radiusKm) {
  return L.latLng(center).toBounds(radiusKm * 2000);
}
