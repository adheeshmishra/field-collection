import SalesComparison from "./SalesComparison";
import ForecastHelp from "./ForecastHelp";
import React from "react";
import { TrendingUp, Route } from "lucide-react";
import {
  factors,
  weights,
  forecast,
  defaults,
  accessLabels,
  directions,
  pct,
} from "@field/survey";
import Card from "./Card";

const fmt = (n) =>
  n == null
    ? "—"
    : n.toLocaleString("en-IN", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      });
function Input({ label, field, values, set }) {
  return (
    <label>
      {label}
      <div className="control">
        <input
          type="number"
          step="any"
          min="0"
          placeholder={String(defaults[field])}
          value={values[field] ?? ""}
          onChange={(e) => set(field, e.target.value)}
        />
      </div>
    </label>
  );
}
export function OutletFlow({ row, change }) {
  const values = row.flow || {};
  const set = (k, v) => change("flow", { ...values, [k]: v }, true);
  return (
    <Card icon={Route} title="Traffic shared with proposed site">
      <p>
        Estimate the share of this outlet’s customers using the proposed road
        corridor. Set it to 0 for unrelated routes. Of that shared traffic, what
        percentage travels towards the site’s primary destination?
      </p>
      <div className="grid">
        <Input label="Shared traffic (%)" field="shared" {...{ values, set }} />
        <Input
          label="Primary direction (%)"
          field="forwardPct"
          {...{ values, set }}
        />
      </div>
      <p>
        Blank values assume 100% shared and 50% in each direction. Use
        directional counts where available. Enter the road distance in the
        outlet profile, excluding any extra U-turn distance.
      </p>
    </Card>
  );
}
export default function SalesForecast({ survey, change, editOutlet }) {
  const m = forecast(survey);
  const values = survey.forecast || {};
  const set = (k, v) => change("forecast", { ...values, [k]: v });
  const base = m.base;
  return (
    <Card icon={TrendingUp} title="Proposed site sales estimate">
      <p>
        Two estimates for the proposed site and their equal-weight average. All
        volumes are in kilolitres (KL).
      </p>
      <ForecastHelp model={m} />
      <SalesComparison model={m} />
      <h3>Method A · Road access</h3>
      <p>
        Choose a primary travel direction and use it consistently for all
        outlets. For a divided road, include the extra distance to a legal
        crossing and back. Road access is entered manually.
      </p>
      <div className="grid">
        <label>
          Primary direction
          <div className="control">
            <input
              placeholder="e.g. Ahmedabad to Sanand"
              maxLength={60}
              value={values.direction || ""}
              onChange={(e) => set("direction", e.target.value)}
            />
          </div>
        </label>
        {directions.map((k, i) => (
          <label key={k}>
            {i ? "Reverse" : "Primary"} approach
            <select
              value={values[k] || "direct"}
              onChange={(e) => set(k, e.target.value)}
            >
              {Object.entries(accessLabels).map(([v, name]) => (
                <option key={v} value={v}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
        {directions.map(
          (k, i) =>
            values[k] === "detour" && (
              <Input
                key={k}
                field={k + "Km"}
                label={(i ? "Reverse" : "Primary") + " extra round trip (km)"}
                {...{ values, set }}
              />
            ),
        )}
      </div>
      <details className="forecastSettings">
        <summary>Model assumptions</summary>
        <p>
          Distance scale is the distance at which a station’s weight halves. A
          relative attractiveness of 100% gives the proposed site the same
          starting weight as each existing outlet. Blank inputs use 3 km and
          100%. Adjust these using comparable openings.
        </p>
        <div className="grid">
          <Input
            field="benchmark"
            label="Full-score area (m²)"
            {...{ values, set }}
          />
          <Input
            field="halfKm"
            label="Distance scale (km)"
            {...{ values, set }}
          />
          <Input
            field="strength"
            label="Relative attractiveness (%)"
            {...{ values, set }}
          />
        </div>
      </details>
      {m.error ? (
        <p role="alert" className="warn">
          {m.error}
        </p>
      ) : (
        <>
          {base ? (
            <>
              <h3>
                Method A ·{" "}
                {m.proximity
                  ? "Sales calculation"
                  : "Partial or road-only preview"}{" "}
                · KL/month
              </h3>
              <div className="forecastStats">
                {[
                  ["Surveyed", m.volume / 12],
                  ["After captive diesel", m.poolMonthly],
                  ["Open to switching", m.complete ? m.openMonthly : null],
                  ["After road access & competition", base.monthly],
                ].map(([label, v]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <strong>{fmt(v)}</strong>
                  </div>
                ))}
              </div>
              <p>
                Road access alone suggests {fmt(m.roadMonthly)} KL/month.{" "}
                {m.complete &&
                  "Applying the score gap to each outlet reduces this by " +
                    fmt(m.roadMonthly - base.monthly) +
                    " KL/month."}
              </p>
              <h3>Outlet strength · points out of 100</h3>
              <div className="scroll">
                <table>
                  <tbody>
                    <tr>
                      <td>Outlet</td>
                      {factors.map((f, i) => (
                        <td key={f}>
                          {f} / {weights[i]}
                        </td>
                      ))}
                      <td>Score</td>
                      <td>Open</td>
                    </tr>
                    {m.entries.map(({ i, name, score: s }) => (
                      <tr key={i}>
                        <td>
                          <button
                            className="plain"
                            onClick={() => editOutlet(i)}
                          >
                            {name} ↗
                          </button>
                        </td>
                        {s.points.map((v, j) => (
                          <td key={j}>
                            {fmt(v)} {j === 4 && v != null ? s.source : ""}
                          </td>
                        ))}
                        <td>{fmt(s.total)}</td>
                        <td>{s.gap == null ? "—" : pct(s.gap, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {m.entries
                .filter((x) => x.score.gaps.length)
                .map((x) => (
                  <p key={x.i}>
                    {x.name} · Enter {x.score.gaps.join(", ")} in Trading Area.
                  </p>
                ))}
              <h3>Method A · Monthly scenarios in KL</h3>
              <div className="scroll">
                <table>
                  <tbody>
                    <tr>
                      <td>Site attractiveness</td>
                      <td>MS</td>
                      <td>HSD</td>
                      <td>Total</td>
                    </tr>
                    {m.scenarios.map((s, i) => (
                      <tr key={i}>
                        <td>
                          {["Lower", "Base", "Higher"][i]} ·{" "}
                          {fmt(s.multiplier * m.strength * 100)}%
                        </td>
                        <td>{fmt(s.ms / 12)}</td>
                        <td>{fmt(s.hsd / 12)}</td>
                        <td>{fmt(s.monthly)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                Lower and higher scenarios halve or double the site’s weight.
                These are sensitivity scenarios. Statistical confidence is
                unknown.
              </p>
            </>
          ) : (
            <p>
              Enter annual MS and HSD sales and either a distance or both GPS
              positions to calculate an estimate.
            </p>
          )}
          <h3>
            Method A contributions · {m.used} of {survey.ros.length} included
          </h3>
          <div className="scroll">
            <table>
              <tbody>
                <tr>
                  <td>Outlet</td>
                  <td>Distance</td>
                  <td>Shared</td>
                  <td>Primary</td>
                  <td>Eligible KL/mo</td>
                  <td>Road share</td>
                  <td>Capture*</td>
                  <td>KL / month</td>
                </tr>
                {m.entries.map((x) => (
                  <tr key={x.i}>
                    <td>
                      <button className="plain" onClick={() => editOutlet(x.i)}>
                        {x.name} ↗
                      </button>
                    </td>
                    {x.missing ? (
                      <td colSpan="7">{x.missing}</td>
                    ) : (
                      <>
                        <td>
                          {x.km == null ? "—" : fmt(x.km) + " km · " + x.source}
                        </td>
                        <td>{pct(x.shared, 1)}</td>
                        <td>{pct(x.forward, 1)}</td>
                        <td>{fmt(x.pool / 12)}</td>
                        <td>{pct(x.road, 1)}</td>
                        <td>{pct(x.fraction, 1)}</td>
                        <td>{fmt(x.combined / 12)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            * Capture applies to petrol and non-captive diesel. Select an outlet
            to adjust shared traffic and direction.
          </p>
          {m.warnings.map((w) => (
            <p className="forecastWarning" key={w}>
              {w}
            </p>
          ))}
        </>
      )}
    </Card>
  );
}
