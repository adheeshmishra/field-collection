import SalesComparison from "./SalesComparison";
import React, { useRef } from "react";
import { CircleHelp, X } from "lucide-react";
import { defaults, roadSteps } from "@field/survey";

const num = (v) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const percent = (v) => num(v * 100) + "%";
function Breakdown({ headers, rows }) {
  return (
    <table className="explainTable">
      <thead>
        <tr>
          {headers.map((h) => (
            <th scope="col" key={h}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((v, j) => (
              <td key={j}>{v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function SurveyResult({ m }) {
  if (!m.base)
    return (
      <p>
        {m.error ||
          "Enter petrol and diesel sales and outlet distances to see your own calculation here."}
      </p>
    );
  const included = m.entries.filter((x) => !x.missing);
  return (
    <>
      <div className="formula">
        <strong>
          {m.complete ? "Method A contribution" : "Road-only preview"} ·{" "}
          {num(m.base.monthly)} KL/month
        </strong>
        <p>
          {num(m.base.ms / 12)} KL petrol + {num(m.base.hsd / 12)} KL diesel,
          across {m.used} of {m.entries.length} outlets. Totals use unrounded
          values.
        </p>
      </div>
      {!m.complete && (
        <p className="forecastWarning">
          Some outlets have incomplete scores. Your preview skips the switching
          step for every outlet until those scores are complete.
        </p>
      )}
      <p>Open an outlet to follow the calculation using your figures.</p>
      {included.map((x) => (
        <details className="helpOutlet" key={x.i}>
          <summary>
            {x.name} · {num(x.combined / 12)} KL/month
          </summary>
          <ul>
            <li>
              Monthly sales start at {num(x.ms / 12)} KL petrol and{" "}
              {num(x.hsd / 12)} KL diesel.
            </li>
            <li>
              Removing {x.captive == null ? "an assumed 0" : num(x.captive)}%
              captive diesel leaves <b>{num(x.pool / 12)} KL</b>.
            </li>
            {m.complete && (
              <li>
                A score of {num(x.score.total)}/100 leaves{" "}
                {percent(x.score.gap)} open to switching, or{" "}
                <b>{num((x.pool * x.score.gap) / 12)} KL</b>.
              </li>
            )}
            <li>
              {percent(x.shared)} use the same corridor. {percent(x.forward)} of
              those travel in the primary direction.{" "}
              {x.km != null && "The outlet is " + num(x.km) + " km away."}
            </li>
            <li>
              After distance, access and competition, the proposed site wins an
              estimated {percent(x.road)} of the{" "}
              {m.complete ? "switchable" : "eligible"} volume.
            </li>
            <li>
              <b>
                {num(x.pool / 12)} KL{" "}
                {m.complete && "× " + percent(x.score.gap)} × {percent(x.road)}{" "}
                ≈ {num(x.combined / 12)} KL/month
              </b>
            </li>
          </ul>
        </details>
      ))}
      {m.entries
        .filter((x) => x.missing)
        .map((x) => (
          <p key={x.i}>
            {x.name} excluded · {x.missing}
          </p>
        ))}
    </>
  );
}
export default function ForecastHelp({ model: m }) {
  const dialog = useRef(null);
  const half = m.half ?? defaults.halfKm;
  return (
    <>
      <button
        className="forecastHelp"
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current.showModal();
          dialog.current.scrollTop = 0;
        }}
      >
        <CircleHelp />
        How is this calculated?
      </button>
      <dialog
        ref={dialog}
        className="forecastDialog"
        aria-labelledby="forecastTitle"
      >
        <div className="forecastTop">
          <strong id="forecastTitle">Where will our sales come from?</strong>
          <button type="button" onClick={() => dialog.current.close()}>
            <X aria-hidden="true" />
            Close
          </button>
        </div>
        <div className="forecastBody">
          <SalesComparison model={m} compact />
          <h3>Method A · Worked example</h3>
          <p>
            Imagine a nearby petrol pump sells <b>300 KL every month</b>. If we
            open a new pump down the road, how much of that business could we
            win?
          </p>
          <div className="formula">
            <strong>Worked example · 7,800 litres a month</strong>
            <p>
              Follow one fictional outlet below. One kilolitre (KL) is 1,000
              litres.
            </p>
            <ol className="volumeSteps">
              {[
                ["Monthly sales", "300 KL"],
                ["After captive diesel", "260 KL"],
                ["Open to switching", "31.2 KL"],
                ["Our share", "7.8 KL"],
              ].map(([label, value]) => (
                <li key={label}>
                  <span>{label}</span>
                  <b>{value}</b>
                </li>
              ))}
            </ol>
            <a
              href="#surveyResult"
              onClick={(e) => {
                e.preventDefault();
                dialog.current.querySelector("#surveyResult").focus();
              }}
            >
              Jump to my survey ↓
            </a>
          </div>
          <h3>1. How much business is available?</h3>
          <p>
            The pump sells 100 KL of petrol and 200 KL of diesel. Its owner uses
            20% of the diesel for their own trucks. Those 40 KL are captive
            sales, so we leave them out.
          </p>
          <Breakdown
            headers={["Fuel", "Sold each month", "Available"]}
            rows={[
              ["Petrol (MS)", "100 KL", "100 KL"],
              ["Diesel (HSD)", "200 KL", "160 KL"],
              ["Total", "300 KL", "260 KL"],
            ]}
          />
          <h3>2. Why would customers leave?</h3>
          <p>
            A truck operator may stay for credit. A family may return for good
            service. We give the existing pump points for five reasons customers
            might stay.
          </p>
          <Breakdown
            headers={["Factor", "What we found", "Points"]}
            rows={[
              ["Canopy", "Shelter while refuelling", "10 / 10"],
              ["Credit", "Fleet customers can pay later", "30 / 30"],
              ["Automation", "Automated dispensing", "10 / 10"],
              [
                "Size",
                "30 m × 40 m = 1,200 m², two-thirds of the 1,800 m² example benchmark",
                "20 / 30",
              ],
              ["Service", "4.5 out of 5 stars", "18 / 20"],
              ["Total", "Outlet strength", "88 / 100"],
            ]}
          />
          <p>
            We assume the 12 remaining points mean 12% of the available volume
            could switch. That’s a planning assumption. We haven’t measured
            customer loyalty.
          </p>
          <div className="formula">
            <strong>260 KL × 12% = 31.2 KL open to switching</strong>
          </div>
          <h3>3. Can those drivers reach us?</h3>
          <p>
            Imagine two pumps equally far from us. One is on our side of a
            divided highway. Drivers on the other side need a U-turn.
          </p>
          <Breakdown
            headers={["Travel", "Same side", "Opposite side"]}
            rows={[
              ["Distance", "1 km", "1 km"],
              ["Extra travel", "0 km", "4 km"],
              ["Effective distance", "1 km", "5 km"],
            ]}
          />
          <p>
            The longer trip makes our pump less attractive. A blocked approach
            contributes zero. For the survey, enter the actual detour and
            direction split.
          </p>
          <h3>4. Who else can win that business?</h3>
          <p>
            Back to our 31.2 KL. Suppose half travels on our route. That leaves
            15.6 KL. If drivers see two equally attractive choices, our pump
            gets half of that.
          </p>
          <div className="formula">
            <strong>31.2 KL × 50% × 50% = 7.8 KL/month</strong>
            <p>
              That’s how a 12% switching opportunity becomes 3% of the 260 KL
              available.
            </p>
          </div>
          <h3>What would fair share predict for that same pump?</h3>
          <p>
            Suppose this is the only existing pump in the survey. Method B
            shares its full 300 KL equally between the existing pump and the
            proposed pump.
          </p>
          <Breakdown
            headers={["Method", "Monthly calculation", "Result"]}
            rows={[
              ["A · Proximity + facilities", "260 × 12% × 25%", "7.8 KL"],
              ["B · Fair share", "300 ÷ (1 + 1)", "150 KL"],
              ["Average", "(7.8 + 150) ÷ 2", "78.9 KL"],
            ]}
          />
          <p>
            The gap is large because fair share assumes we can win half of all
            sales, even fuel reserved for the owner's trucks. Check those
            assumptions before relying on the midpoint.
          </p>
          <h3 id="surveyResult" tabIndex={-1}>
            5. How does Method A work for my outlets?
          </h3>
          <SurveyResult m={m} />
          <details className="helpOutlet">
            <summary>Show the maths behind distance and competition</summary>
            <p>
              Distance reduces the weight of a pump in the calculation. At{" "}
              {half} km the weight halves. These percentages show attraction
              before competition.
            </p>
            <Breakdown
              headers={["Effective distance", "Weight remaining"]}
              rows={[...new Set([0, 1, half, 5, 15, 50])]
                .sort((a, b) => a - b)
                .map((k) => [
                  num(k) + " km",
                  percent(1 / (1 + (k / half) ** 2)),
                ])}
            />
            <ul>
              {roadSteps({
                ...m,
                half,
                complete: m.base ? m.complete : true,
              }).map((t) => (
                <li key={t}>{t}</li>
              ))}
              <li>
                Area points use your full-score benchmark of{" "}
                {num(m.benchmark ?? defaults.benchmark)} m², capped at 30
                points. Reviews earn four points per star, using CSS when Google
                ratings are missing.
              </li>
              <li>
                Lower and higher scenarios halve or double the proposed pump’s
                attraction. They show how much that assumption matters.
              </li>
            </ul>
          </details>
          <h3>What could change the answer?</h3>
          <ul>
            <li>
              A perfect score leaves zero sales open to switching in this model.
              Better prices, shorter queues or easier entry could still win
              customers.
            </li>
            <li>
              Missing competitor GPS positions can make the estimate too high.
              Enter road distances where available.
            </li>
            <li>
              The 15 km and 50 km maps help identify demand. New housing, ports,
              mines and future projects add no extra litres automatically.
            </li>
            <li>
              Check the estimate against similar openings before making an
              investment decision. Compare the forecast with actual sales and
              adjust the assumptions.
            </li>
          </ul>
        </div>
      </dialog>
    </>
  );
}
