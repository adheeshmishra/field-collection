import React from "react";
import { ChevronDown, CalendarDays } from "lucide-react";
import {
  org,
  area,
  times,
  required,
  options,
  numeric,
  integer,
  max,
} from "@field/survey";
const hints = [
  "Enter full name",
  "Select region",
  "Enter state or operating group",
  "Enter division",
  "Enter territory name",
];
export default function SurveyField({ k, ro, label, d, r, change }) {
  const val = (ro ? r : d)[k] || "",
    opts = options[k],
    num = numeric(k);
  const props = {
    value: val,
    onChange: (e) => change(k, e.target.value, ro),
    "aria-label": label,
  };
  return (
    <label key={k}>
      {label}
      {required.includes(k) && <b> *</b>}
      <div className="control">
        {opts ? (
          <>
            <select {...props} className={val ? "" : "empty"}>
              <option value="">{hints[org.indexOf(k)] || "Select"}</option>
              {opts.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            <ChevronDown size={16} />
          </>
        ) : (
          <>
            <input
              {...props}
              list={k === "Company" ? "companies" : undefined}
              maxLength={120}
              type={num ? "number" : times.includes(k) ? "time" : "text"}
              min={num ? 0 : undefined}
              max={num ? max(k) : undefined}
              step={integer(k) ? 1 : "any"}
              readOnly={k === area[1]}
              placeholder={
                hints[org.indexOf(k)] ||
                (k === area[0]
                  ? "Enter trading area name"
                  : num
                    ? "0"
                    : "Enter value")
              }
            />
            {k === area[1] && <CalendarDays size={18} />}
          </>
        )}
      </div>
    </label>
  );
}
