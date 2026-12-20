import { maxBytes } from "@field/survey";
const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export async function submitSurvey(survey) {
  const body = JSON.stringify(survey);
  if (new Blob([body]).size > maxBytes)
    throw Error("Survey exceeds 4.3 MB. Remove some photos and retry.");
  const response = await fetch(base + "/api/surveys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/pdf")
  ) {
    const error = await response.json().catch(() => null);
    throw Error(
      error?.error || "Submission failed. Check the API URL and server.",
    );
  }
  return response.blob();
}

export async function findNearby(geo, radius, signal) {
  const res = await fetch(base + "/api/nearby", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      latitude: Number(geo.latitude),
      longitude: Number(geo.longitude),
      radius,
    }),
    signal,
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Nearby search failed.");
  return result;
}
