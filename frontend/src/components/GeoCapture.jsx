import React, { useEffect, useRef, useState } from "react";
import { LocateFixed, ExternalLink } from "lucide-react";
import { geoIssue } from "@field/survey";

export default function GeoCapture({ value, onChange }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  function capture() {
    if (!window.isSecureContext || !navigator.geolocation)
      return setError(
        "Use HTTPS or localhost for GPS, or enter coordinates below.",
      );
    setPending(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        if (!alive.current) return;
        setPending(false);
        onChange({
          latitude: String(coords.latitude),
          longitude: String(coords.longitude),
          accuracy: coords.accuracy,
          source: "device",
          capturedAt: new Date(timestamp).toISOString(),
        });
      },
      (err) => {
        if (!alive.current) return;
        setPending(false);
        setError(
          err.code === 1
            ? "Allow location access in browser settings or enter coordinates below."
            : "Location unavailable. Retry outdoors or enter coordinates below.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }
  function edit(key, v) {
    const next = {
      source: "manual",
      latitude: value?.latitude ?? "",
      longitude: value?.longitude ?? "",
      [key]: v,
    };
    onChange(next.latitude || next.longitude ? next : null);
    setError("");
  }
  return (
    <div className="gps">
      <div className="row tabs">
        <button disabled={pending} onClick={capture}>
          <LocateFixed />
          {pending ? "Locating…" : value ? "Recapture GPS" : "Capture GPS"}
        </button>
        {value && !geoIssue(value) && (
          <a
            target="_blank"
            rel="noreferrer"
            href={
              "https://maps.google.com/?q=" +
              encodeURIComponent(value.latitude + "," + value.longitude)
            }
          >
            View on map <ExternalLink size={14} />
          </a>
        )}
        {value && (
          <button
            disabled={pending}
            onClick={() => {
              onChange(null);
              setError("");
            }}
          >
            Clear location
          </button>
        )}
      </div>
      <div className="grid">
        {["latitude", "longitude"].map((k, i) => (
          <label key={k}>
            {i ? "Longitude" : "Latitude"}
            <div className="control">
              <input
                disabled={pending}
                value={value?.[k] ?? ""}
                placeholder={i ? "−180 to 180" : "−90 to 90"}
                onChange={(e) => edit(k, e.target.value)}
              />
            </div>
          </label>
        ))}
      </div>
      <p aria-live="polite">
        {value?.source === "device"
          ? "Accuracy ±" +
            Math.round(value.accuracy) +
            " m · " +
            new Date(value.capturedAt).toLocaleString()
          : value
            ? value.source === "map"
              ? "Mapped point · verify at the outlet"
              : "Manual coordinates"
            : "Capture your current position or enter decimal coordinates."}
      </p>
      {(error || geoIssue(value)) && (
        <p role="alert" className="warn">
          {error || geoIssue(value)}
        </p>
      )}
    </div>
  );
}
