import { zoneBounds } from "../services/mapBounds";
import { findNearby } from "../services/api";
import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { geoIssue, pct } from "@field/survey";

const position = (g) =>
  g && !geoIssue(g) ? [Number(g.latitude), Number(g.longitude)] : null;
export default function SurveyMap({
  rows,
  reference,
  site,
  total,
  target,
  includeArea,
}) {
  const host = useRef(),
    map = useRef(),
    bounds = useRef();
  const [data, setData] = useState(null);
  const [focus, setFocus] = useState(50);
  const [show, setShow] = useState(true);
  const [rings, setRings] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const m = L.map(host.current, { scrollWheelZoom: false }).setView(
      [22, 79],
      5,
    );
    map.current = m;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    })
      .on("tileerror", () => setFailed(true))
      .addTo(m);
    return () => m.remove();
  }, []);
  useEffect(() => {
    setData(null);
    if (!includeArea || !position(site)) return;
    const ctrl = new AbortController();
    const timer = setTimeout(
      () =>
        findNearby(site, 50000, ctrl.signal)
          .then((x) => {
            if (!ctrl.signal.aborted) setData(x);
          })
          .catch(() => {
            if (!ctrl.signal.aborted)
              setData({ source: "Area search unavailable", points: [] });
          }),
      900,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [site?.latitude, site?.longitude, includeArea]);
  useEffect(() => {
    if (!data || !show) return;
    const layer = L.layerGroup().addTo(map.current);
    for (const p of data.points) {
      const el = document.createElement("span");
      el.textContent = [
        p.kind || p.status,
        p.name,
        p.km.toFixed(1) + " km",
      ].join(" · ");
      L.circleMarker([p.latitude, p.longitude], {
        radius: 6,
        color: "#fff",
        weight: 1,
        fillColor: p.kind ? "#783dba" : "#b7520d",
        fillOpacity: 1,
      })
        .bindPopup(el)
        .addTo(layer)
        .bringToBack();
    }
    return () => layer.remove();
  }, [data, show]);
  useEffect(() => {
    const m = map.current,
      layer = L.layerGroup().addTo(m);
    const extent = L.latLngBounds([]),
      origin = position(reference.geo),
      destination = position(target?.geo);
    const mark = (point, label, color, description) => {
      const el = document.createElement("div");
      el.textContent = description;
      L.circleMarker(point, {
        color: "#fff",
        fillColor: color,
        fillOpacity: 1,
        radius: 12,
        weight: 2,
      })
        .bindTooltip(label, {
          direction: "center",
          permanent: true,
          className: "mapNumber",
        })
        .bindPopup(el)
        .addTo(layer);
      extent.extend(point);
    };
    const center = position(site);
    if (center && rings)
      for (const km of [50, 15]) {
        L.circle(center, {
          radius: km * 1000,
          color: km === 50 ? "#295cbd" : "#00776e",
          interactive: false,
          weight: 2,
          fillOpacity: 0.09,
        })
          .bindTooltip(km + " km")
          .addTo(layer);
        extent.extend(zoneBounds(center, km));
      }
    if (origin && destination) {
      L.polyline([origin, destination], {
        color: "#2146bc",
        dashArray: "6 5",
      }).addTo(layer);
      extent.extend(origin);
      extent.extend(destination);
    }

    for (const x of rows) {
      const point = position(x.r.geo);
      if (point)
        mark(
          point,
          String(x.i + 1),
          x.r === reference ? "#122e49" : "#00776e",
          [
            x.name,
            x.code,
            x.company,
            "MS " + x.vol[0] + " KL",
            "HSD " + x.vol[1] + " KL",
            pct(x.vol[2], total[2]) + " of recorded sales",
          ].join(" · "),
        );
    }
    if (position(site)) mark(position(site), "S", "#295cbd", "Proposed site");
    bounds.current = extent;
    if (center && focus)
      m.fitBounds(zoneBounds(center, focus), {
        padding: [10, 10],
      });
    else if (extent.isValid())
      m.fitBounds(extent, { padding: [20, 20], maxZoom: 16 });
    return () => layer.remove();
  }, [rows, reference, site, target, rings, total, focus]);
  return (
    <>
      <div className="row tabs">
        {position(site) && (
          <>
            {[15, 50].map((k) => (
              <button
                key={k}
                onClick={() => {
                  setFocus(k);
                  map.current.fitBounds(zoneBounds(position(site), k), {
                    padding: [10, 10],
                  });
                }}
              >
                {k === 15 ? "Primary · 15 km" : "Both zones · 50 km"}
              </button>
            ))}
            <button onClick={() => setRings(!rings)}>
              {rings ? "Hide" : "Show"} rings
            </button>
            {data?.points.length > 0 && (
              <button onClick={() => setShow(!show)}>
                {show ? "Hide" : "Show"} drivers & projects
              </button>
            )}
          </>
        )}
        <button
          onClick={() => {
            setFocus(0);
            if (bounds.current.isValid())
              map.current.fitBounds(bounds.current, {
                padding: [20, 20],
                maxZoom: 16,
              });
          }}
        >
          Fit map
        </button>
      </div>
      <div className="surveyMap" ref={host} />
      <p>
        {position(site) &&
          "S marks the proposed site. Teal covers 0–15 km and blue covers over 15–50 km."}{" "}
        Select a numbered outlet for details.{" "}
        {position(reference.geo) &&
          position(target?.geo) &&
          "The dashed line measures from the reference outlet."}
      </p>
      {includeArea && position(site) && (
        <p>
          {data ? data.source : "Looking up drivers and projects…"}
          {show && data?.points.length > 0
            ? " · Purple marks volume drivers. Orange marks future projects. Select a point for details."
            : ""}
        </p>
      )}
      {failed && (
        <p className="warn">
          Some street tiles could not load. Coordinates remain available below.
        </p>
      )}
    </>
  );
}
