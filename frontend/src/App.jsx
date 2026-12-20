import MapPanel from "./components/MapPanel";
import SalesForecast, { OutletFlow } from "./components/SalesForecast";
import ReferenceReview from "./components/ReferenceReview";
import Nearby from "./components/Nearby";
import { sampleSurvey } from "./services/sample";
// import TrafficStep from "./components/TrafficStep";
import SurveyField from "./components/SurveyField";
import Card from "./components/Card";
import React, { useState, useEffect } from "react";
import { set, values } from "idb-keyval";
import Sign from "./components/Sign";
import GeoCapture from "./components/GeoCapture";
import { submitSurvey } from "./services/api";
import FieldPhotos from "./components/FieldPhotos";
import { migrate } from "./services/drafts";
import {
  FlaskConical,
  ArrowRight,
  ArrowLeft,
  FolderOpen,
  Save,
  MapPin,
  UserRound,
  Fuel,
  FileText,
  CloudCheck,
  Plus,
  Building2,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./styles/app.css";
import {
  org,
  area,
  site,
  identity,
  sales,
  contextFields,
  location,
  facilities,
  analyse,
  geoIssue,
  score,
  factors,
  weights,
  issue,
  summary,
} from "@field/survey";
function LiveScore({ r, d }) {
  const s = score(r, Number(d.forecast?.benchmark) || 1800);
  return (
    <div className="forecastSettings">
      <h3>
        Outlet strength ·{" "}
        {s.total == null ? "Incomplete" : s.total.toFixed(1) + " / 100"}
      </h3>
      <p>
        {factors
          .map(
            (f, i) =>
              f + " " + (s.points[i]?.toFixed(1) ?? "—") + "/" + weights[i],
          )
          .join(" · ")}
      </p>
      <p>
        {s.gaps.length
          ? "Complete the missing factors above. Area uses frontage and depth. Service uses Google rating or CSS."
          : (100 * s.gap).toFixed(1) +
            "% potentially open to switching before road access and competition."}
      </p>
    </div>
  );
}
function ProposedMap({ d }) {
  const { rows, ref, total } = React.useMemo(
    () => analyse(d),
    [d.ros, d.referenceIndex],
  );
  if (!d.geo || geoIssue(d.geo)) return null;
  return (
    <Card title="Trading area map" icon={MapPin}>
      <MapPanel
        rows={rows}
        site={d.geo}
        reference={ref}
        total={total}
        includeArea={d.includeArea !== false}
      />
    </Card>
  );
}
const steps = [
  "Survey details",
  "Proposed site",
  "Trading Area",
  // "Traffic count",
  "Review & submit",
];
const newRO = () => ({ photos: [], Nation: "India" });
const fresh = () => ({
  id: crypto.randomUUID(),
  ros: [newRO()],
  [area[1]]: new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }),
});
export default function App({ initial }) {
  const [d, update] = useState(() => initial || fresh()),
    [step, jump] = useState(0),
    [idx, choose] = useState(0),
    [list, show] = useState(null),
    [status, msg] = useState(""),
    [busy, lock] = useState(false);
  const r = d.ros[idx];
  function persist() {
    return set(d.id, d)
      .then(() => {
        localStorage.active = d.id;
        msg("Saved on this device");
        return true;
      })
      .catch(() => msg("Draft save failed. Check device storage."));
  }
  useEffect(() => {
    persist();
  }, [d]);
  function go(n) {
    jump(n);
    window.scrollTo(0, 0);
  }
  function change(k, v, ro = false) {
    update((old) => {
      const patch = k === "photoBatch" ? v : { [k]: v };
      if (k === "geo") patch.nearby = null;
      if (k === "ros" && v.length < old.ros.length) {
        const previous = old.ros[old.referenceIndex ?? 0];
        patch.referenceIndex = Math.max(0, v.indexOf(previous));
      }
      return {
        ...old,
        ...(old.sample ? { sampleEdited: true } : {}),
        signature: "",
        ...(ro
          ? { ros: old.ros.map((a, i) => (i === idx ? { ...a, ...patch } : a)) }
          : patch),
      };
    });
  }
  const field = (k, ro = false, label = k) => (
    <SurveyField key={k} {...{ k, ro, label, d, r, change }} />
  );
  const grid = (keys, ro = false) => (
    <div className="grid">{keys.map((k) => field(k, ro))}</div>
  );
  function editOutlet(index) {
    choose(index);
    go(2);
  }
  function addMapped(item) {
    const found = d.ros.findIndex(
      (r) =>
        r.mapId === item.url ||
        (r.geo &&
          Number(r.geo.latitude) === item.latitude &&
          Number(r.geo.longitude) === item.longitude),
    );
    if (found !== -1) return editOutlet(found);
    const empty = d.ros.findIndex((r) =>
      Object.keys(r).every(
        (k) =>
          (k === "Nation" && r[k] === "India") ||
          (k === "photos" && !r.photos.length),
      ),
    );
    if (empty < 0 && d.ros.length >= 10)
      return alert("The survey already has 10 outlets.");
    const rows = [...d.ros],
      index = empty < 0 ? rows.length : empty;
    rows[index] = {
      ...newRO(),
      [identity[0]]: item.name,
      mapId: item.url,
      geo: {
        latitude: String(item.latitude),
        longitude: String(item.longitude),
        source: "map",
      },
    };
    change("ros", rows);
    editOutlet(index);
  }
  async function submit() {
    const err = issue(d);
    if (err) return alert(err);
    lock(true);
    try {
      const pdf = await submitSurvey({
        ...d,
        includeArea: Boolean(d.geo) && d.includeArea !== false,
        includePublicPhotos: d.includePublicPhotos !== false,
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(pdf);
      a.download = d[area[0]] + " survey.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      if (!d.sample) alert("Survey submitted. Your PDF is ready.");
    } catch (error) {
      alert(error.message);
    } finally {
      lock(false);
    }
  }
  function open(item) {
    update(migrate(item));
    choose(0);
    show(null);
    go(0);
  }
  return (
    <>
      <header>
        <div className="wrap row">
          <div className="brand">
            <MapPin />
            <strong>Field Collection</strong>
          </div>
          <div className="grow" />
          <button
            className="sampleButton"
            disabled={busy}
            onClick={async () => {
              if (!(await persist()))
                return alert(
                  "Unable to save your current draft. Check device storage.",
                );
              const sample = sampleSurvey(fresh());
              if (d.geo) sample.geo = d.geo;
              open(sample);
              go(1);
            }}
          >
            <FlaskConical />
            Fill sample data
          </button>
          <button className="plain" onClick={async () => show(await values())}>
            <FolderOpen /> My surveys
          </button>
          <button
            onClick={async () => {
              alert(
                (await persist())
                  ? "Draft saved on this device."
                  : "Check device storage.",
              );
            }}
          >
            <Save />
            Save draft
          </button>
        </div>
      </header>
      <main className="wrap">
        <article>
          <div className="tag">
            FIELD SURVEY{" "}
            <i>{d.sample && !d.sampleEdited ? "Sample" : "Draft"}</i>
          </div>
          <h1>Trading Area Survey</h1>
          <p>Collect site and outlet data for your trading area.</p>
        </article>
        <nav>
          {steps.map((s, i) => (
            <React.Fragment key={s}>
              {i > 0 && <hr />}
              <button
                className={i === step ? "active" : i < step ? "past" : ""}
                onClick={() => go(i)}
              >
                <span>{i + 1}</span>
                <strong>{s}</strong>
              </button>
            </React.Fragment>
          ))}
        </nav>
        {d.sample && !d.sampleEdited && (
          <div className="sampleNotice">
            <FlaskConical size={18} />
            Sample data loaded. Enter site coordinates and go to Review &amp;
            submit to download the PDF.
          </div>
        )}
        {step === 0 && (
          <>
            <Card icon={UserRound} title="Surveyor & organisation">
              {grid(org)}
            </Card>
            <Card icon={MapPin} title="Trading area reference">
              {grid(area)}
            </Card>
          </>
        )}
        {step === 1 && (
          <>
            <div className="withNearby">
              <Card icon={MapPin} title="Proposed site">
                {grid(site)}
                <GeoCapture
                  key={d.id}
                  value={d.geo}
                  onChange={(v) => change("geo", v)}
                />
                <FieldPhotos
                  key={"site" + d.id}
                  row={d}
                  onChange={(v) => change("photoBatch", v)}
                />
              </Card>
              <Nearby
                key={JSON.stringify([
                  d.geo?.latitude,
                  d.geo?.longitude,
                  d.id,
                  idx,
                ])}
                geo={d.geo}
                onAdd={addMapped}
                snapshot={d.nearby}
                onSnapshot={(v) => change("nearby", v)}
              />
            </div>
            <ProposedMap d={d} />
          </>
        )}
        {step === 2 && (
          <>
            <div className="row tabs">
              {d.ros.map((o, i) => (
                <button
                  key={i}
                  className={idx === i ? "primary" : ""}
                  onClick={() => choose(i)}
                >
                  RO {i + 1}
                </button>
              ))}
              {d.ros.length < 10 && (
                <button
                  onClick={() => {
                    change("ros", [...d.ros, newRO()]);
                    choose(d.ros.length);
                  }}
                >
                  <Plus />
                  Add outlet
                </button>
              )}
              {idx > 0 && (
                <button
                  onClick={() => {
                    if (confirm("Remove this outlet?")) {
                      change(
                        "ros",
                        d.ros.filter((_, i) => i !== idx),
                      );
                      choose(0);
                    }
                  }}
                >
                  Remove outlet
                </button>
              )}
            </div>
            <datalist id="companies">
              {["IOCL", "HPCL", "BPCL", "Shell", "Jio-bp"].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </datalist>
            <Card icon={Fuel} title={"Retail outlet " + (idx + 1)}>
              {grid(identity, true)}
            </Card>
            <OutletFlow row={r} change={change} />
            <Card icon={FileText} title="Sales & operations">
              {grid(sales, true)}
              <p>Total annual sales · {summary([r])[1][3]} KL</p>
            </Card>
            <div className="withNearby">
              <Card icon={MapPin} title="Location & catchment">
                {grid(location, true)}
                <GeoCapture
                  key={d.id + idx}
                  value={r.geo}
                  onChange={(v) => change("geo", v, true)}
                />
                <FieldPhotos
                  key={"outlet" + d.id + idx}
                  row={r}
                  onChange={(v) => change("photoBatch", v, true)}
                />
              </Card>
              <Nearby
                key={JSON.stringify([
                  r.geo?.latitude,
                  r.geo?.longitude,
                  d.id,
                  idx,
                ])}
                geo={r.geo}
                snapshot={r.nearby}
                onSnapshot={(v) => change("nearby", v, true)}
              />
            </div>
            <section>
              <details>
                <summary>Demand drivers &amp; population evidence</summary>
                <p>
                  Record field observations and sources. Leave unverified items
                  blank.
                </p>
                {grid(contextFields, true)}
              </details>
            </section>
            <Card icon={Building2} title="Facilities & assessment">
              {grid(facilities, true)}
              <LiveScore r={r} d={d} />
            </Card>
          </>
        )}
        {/* Traffic count paused: <TrafficStep grid={grid} field={field} /> */}
        {step === 3 && (
          <>
            <Card icon={FileText} title="Survey review">
              <p>
                {d[area[0]]} · {d[org[0]]} · {d[area[1]]}
              </p>
              <div className="scroll">
                <table>
                  <tbody>
                    {summary(d.ros).map((row, i) => (
                      <tr key={i}>
                        {row.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {d.sample && (
                <p>
                  Preview only. This PDF uses sample data and will stay out of
                  submitted records.
                </p>
              )}
              <label className="publicChoice">
                <input
                  type="checkbox"
                  checked={d.includePublicPhotos !== false}
                  onChange={(e) =>
                    change("includePublicPhotos", e.target.checked)
                  }
                />
                Include public photos in PDF
              </label>
              <p>
                When generating the report, search Wikimedia Commons using
                rounded coordinates. Include up to four area photos per location
                and look for photos of fuel outlets from saved nearby searches.
                Camera pictures and uploads stay separate.
              </p>
              {issue(d) && <p className="warn">{issue(d)}</p>}
            </Card>
            <Card icon={MapPin} title="Trading area maps">
              <p>
                Primary covers 0–15 km from the proposed site. Secondary covers
                over 15 km through 50 km. GPS positions determine map placement.
              </p>
              {d.geo ? (
                <label className="publicChoice">
                  <input
                    type="checkbox"
                    checked={d.includeArea !== false}
                    onChange={(e) => change("includeArea", e.target.checked)}
                  />
                  Look up mapped demand drivers and future developments for the
                  map and PDF
                </label>
              ) : (
                <p>Enter proposed site coordinates to enable maps.</p>
              )}
              <p>
                The map and PDF use rounded site coordinates with OpenStreetMap
                providers. Confirm project status during field visits.
              </p>
              {["Primary", "Secondary"].map((zone) => (
                <div key={zone}>
                  <h3>{zone} area</h3>
                  <div className="grid">
                    {["Key volume drivers", "Future developments"].map(
                      (k, i) => {
                        const key = zone + " " + k;
                        return (
                          <label key={k}>
                            {k}
                            <textarea
                              maxLength={400}
                              placeholder={
                                i
                                  ? "Project, location, status and expected completion"
                                  : "Residential areas, markets, ports, mines, industry, freight hubs"
                              }
                              value={d[key] || ""}
                              onChange={(e) => change(key, e.target.value)}
                            />
                          </label>
                        );
                      },
                    )}
                  </div>
                </div>
              ))}
            </Card>
            <SalesForecast survey={d} change={change} editOutlet={editOutlet} />
            <ReferenceReview
              survey={d}
              onSelect={(v) => change("referenceIndex", v)}
            />
            {!d.sample && (
              <Card icon={UserRound} title="Surveyor declaration">
                <p>
                  I visited the recorded outlets and verified the information in
                  this survey.
                </p>
                <Sign data={d.signature} save={(v) => change("signature", v)} />
              </Card>
            )}
          </>
        )}
        <footer className="row">
          {step > 0 ? (
            <button onClick={() => go(step - 1)}>
              <ArrowLeft />
              Back
            </button>
          ) : (
            <small>
              <CloudCheck />
              {status}
            </small>
          )}
          <div className="grow" />
          <button
            className="primary"
            disabled={busy}
            onClick={() => (step === 3 ? submit() : go(step + 1))}
          >
            {step === 3
              ? busy
                ? "Preparing PDF…"
                : d.sample
                  ? "Download sample PDF"
                  : "Submit & download PDF"
              : "Continue"}
            <ArrowRight />
          </button>
        </footer>
      </main>
      {list && (
        <div className="overlay">
          <section>
            <h2>My surveys</h2>
            <div className="row">
              <button className="primary" onClick={() => open(fresh())}>
                New survey
              </button>
              <button onClick={() => show(null)}>Close</button>
            </div>
            {list.map((item) => (
              <button key={item.id} onClick={() => open(item)}>
                {item.sample && !item.sampleEdited ? "[Sample] " : ""}
                {item[area[0]] || "Untitled survey"} · {item[area[1]]}
              </button>
            ))}
          </section>
        </div>
      )}
    </>
  );
}
