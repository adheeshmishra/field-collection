import MapPanel from "./MapPanel";
import React, { useState } from "react";
import { analyse, identity, distanceKm, geoIssue } from "@field/survey";
import Card from "./Card";
import { MapPin } from "lucide-react";
export default function ReferenceReview({ survey, onSelect }) {
  const [filter, setFilter] = useState("all");
  const [to, setTo] = useState("site");
  const { rows, ref, total } = analyse(survey);
  const [mapOpen, toggle] = useState(true);
  const [company, selectCompany] = useState("");
  const visible = rows
    .filter(
      (x) =>
        filter === "all" ||
        (filter === "unknown"
          ? x.km == null
          : filter === "outside"
            ? x.km > 10
            : x.km != null && x.km <= Number(filter)),
    )
    .filter((x) => !company || x.company === company);

  const target = to === "site" ? survey : survey.ros[Number(to)];
  const km =
    geoIssue(ref.geo) || geoIssue(target?.geo)
      ? null
      : distanceKm(ref.geo, target?.geo);
  return (
    <Card icon={MapPin} title="Trading area reference">
      <div className="grid">
        <label>
          Reference outlet
          <select
            value={survey.referenceIndex ?? 0}
            onChange={(e) => onSelect(+e.target.value)}
          >
            {survey.ros.map((r, i) => (
              <option key={i} value={i}>
                {i + 1} · {r[identity[0]] || "Unnamed outlet"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Measure from reference to
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="site">Proposed site</option>
            {survey.ros.map((r, i) => (
              <option key={i} value={i}>
                {i + 1} · {r[identity[0]] || "Unnamed outlet"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Show outlets
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All distances</option>
            <option value="unknown">Missing GPS</option>
            {[2, 4, 6, 8, 10].map((n) => (
              <option key={n} value={n}>
                Within {n} km
              </option>
            ))}
            <option value="outside">Beyond 10 km</option>
          </select>
        </label>
      </div>
      <p>
        {km == null
          ? "Record both locations to measure distance."
          : km.toFixed(2) + " km straight-line distance."}{" "}
        Measurements use the reference outlet. Map rings use the proposed site.
        The filter applies only to this view.
      </p>
      <div className="row tabs">
        <button onClick={() => toggle(!mapOpen)}>
          <MapPin />
          {mapOpen ? "Close map" : "Load interactive map"}
        </button>
        <label>
          Company filter{" "}
          <select
            value={company}
            onChange={(e) => selectCompany(e.target.value)}
          >
            <option value="">All companies</option>
            {Array.from(new Set(rows.map((x) => x.company))).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      {mapOpen ? (
        <MapPanel
          includeArea={survey.includeArea !== false}
          rows={visible}
          reference={ref}
          site={survey.geo}
          target={target}
          total={total}
        />
      ) : (
        <p>
          Opening the map requests street tiles for this area from
          OpenStreetMap.
        </p>
      )}
      <div className="scroll">
        <table>
          <tbody>
            <tr>
              <td>Outlet</td>
              <td>Company</td>
              <td>Distance</td>
              <td>Facilities</td>
              <td>Photos</td>
              <td>Map</td>
            </tr>
            {visible.map((x) => (
              <tr key={x.i}>
                <td>
                  {x.i + 1} · {x.name}
                </td>
                <td>{x.company}</td>
                <td>
                  {x.km == null || !Number.isFinite(x.km)
                    ? "—"
                    : x.km.toFixed(2) + " km"}
                </td>
                <td>{x.yes}/19</td>
                <td>{x.r.photos.length}</td>
                <td>
                  {x.r.geo && !geoIssue(x.r.geo) ? (
                    <a
                      href={
                        "https://maps.google.com/?q=" +
                        encodeURIComponent(
                          x.r.geo.latitude + "," + x.r.geo.longitude,
                        )
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open
                    </a>
                  ) : (
                    "Missing GPS"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
