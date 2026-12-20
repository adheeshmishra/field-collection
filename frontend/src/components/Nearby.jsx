import React, { useState, useEffect, useRef } from "react";
import { Fuel, Construction, Search, ExternalLink } from "lucide-react";
import { geoIssue } from "@field/survey";
import { findNearby } from "../services/api";

function Results({ title, items, icon: Icon, onAdd }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="places">
      <h3>
        <Icon size={17} />
        {title} ({items.length})
      </h3>
      {!items.length && <p>No matches returned in this radius.</p>}
      {items.slice(0, expanded ? items.length : 4).map((item) => (
        <div key={item.url + item.name}>
          <a href={item.url} target="_blank" rel="noreferrer">
            <strong>
              {item.name} <ExternalLink size={12} />
            </strong>
            <small>
              {item.metres < 1000
                ? item.metres + " m"
                : (item.metres / 1000).toFixed(2) + " km"}{" "}
              · {item.status}
              {item.detail && item.detail !== item.status
                ? " · " + item.detail
                : ""}
            </small>
          </a>
          {onAdd && Number.isFinite(item.latitude) && (
            <button onClick={() => onAdd(item)}>Add to survey</button>
          )}
        </div>
      ))}
      {items.length > 4 && (
        <button className="plain" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show fewer" : "Show all " + items.length}
        </button>
      )}
    </div>
  );
}
export default function Nearby({ geo, snapshot, onSnapshot, onAdd }) {
  const [radius, setRadius] = useState(snapshot?.radius ?? 2000);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  const ready = geo && !geoIssue(geo);
  async function search() {
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await findNearby(geo, radius, task.signal);
      if (task.signal.aborted) return;
      setResult(data);
      const short = (items) =>
        items.slice(0, 5).map(({ name, status, metres }) => ({
          name: name.slice(0, 90),
          status,
          metres,
        }));
      onSnapshot({
        latitude: geo.latitude,
        longitude: geo.longitude,
        radius,
        asOf: data.asOf,
        source: data.source || "Overpass",
        unavailable: data.unavailable || [],
        outlets: data.outlets.map(
          ({ name, status, metres, latitude, longitude, commons }) => ({
            name: name.slice(0, 90),
            status,
            metres,
            latitude,
            longitude,
            commons,
          }),
        ),
        developments: short(data.developments),
        outletCount: data.outlets.length,
        projectCount: data.developments.length,
      });
    } catch (e) {
      if (!task.signal.aborted)
        setError(e.message || "Unable to reach map service.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="nearby">
      <section>
        <h2>Nearby activity</h2>
        <p>
          {ready
            ? "Search around these coordinates."
            : "Capture GPS or enter coordinates to search this area."}
        </p>
        <label>
          Search radius
          <select
            disabled={busy}
            value={radius}
            onChange={(e) => {
              setRadius(+e.target.value);
              setResult(null);
              setError("");
            }}
          >
            {[1, 2, 5].map((n) => (
              <option key={n} value={n * 1000}>
                {n} km
              </option>
            ))}
          </select>
        </label>
        <button className="primary" disabled={!ready || busy} onClick={search}>
          <Search />
          {busy ? "Searching…" : error ? "Retry search" : "Search nearby"}
        </button>
        <small>
          Search shares rounded coordinates with public OpenStreetMap Overpass
          servers and, if needed in India, Esri Asia.
        </small>
        {snapshot && (
          <div>
            <p>
              Included in PDF · {snapshot.radius / 1000} km ·{" "}
              {snapshot.outletCount} fuel points and {snapshot.projectCount}{" "}
              developments. Public photo matching uses all listed fuel outlets.
            </p>
            <button onClick={() => onSnapshot(null)}>Remove from report</button>
          </div>
        )}
        <div aria-live="polite">
          {error && <p className="warn">{error}</p>}
          {result && (
            <>
              {result.source && (
                <p>
                  Limited coverage via Esri Asia. Includes fuel points, roads
                  and land use only.
                </p>
              )}
              {result.unavailable?.length > 0 && (
                <p className="warn">
                  Unavailable layers · {result.unavailable.join(", ")}
                </p>
              )}
              <Results
                title="Fuel outlets"
                items={result.outlets}
                icon={Fuel}
                onAdd={onAdd}
              />
              <Results
                title="Developments"
                items={result.developments}
                icon={Construction}
              />
              <p>
                Straight-line distances to mapped centres. Projects may be
                missing or outdated. Verify status locally.
              </p>
              <small>
                {result.source ? "Retrieved" : "Map data"} ·{" "}
                {new Date(result.asOf).toLocaleDateString()}
              </small>
            </>
          )}
        </div>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors
        </a>
      </section>
    </aside>
  );
}
