import React from "react";
const fmt = (v) =>
  v == null
    ? "—"
    : v.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
export default function SalesComparison({ model, compact = false }) {
  return (
    <>
      {!compact && (
        <div className="forecastStats comparisonStats" aria-live="polite">
          {model.methods.map(({ name, result }) => (
            <div key={name}>
              <small>{name}</small>
              <strong>{fmt(result?.monthly)}</strong>
              <small>KL / month</small>
            </div>
          ))}
        </div>
      )}
      {!compact && (
        <div className="scroll">
          <table className="comparisonTable">
            <tbody>
              <tr>
                <td>Estimate</td>
                <td>Petrol KL/month</td>
                <td>Diesel KL/month</td>
                <td>Total KL/month</td>
                <td>Total KL/year</td>
              </tr>
              {model.methods.map(({ name, result }) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{fmt(result && result.ms / 12)}</td>
                  <td>{fmt(result && result.hsd / 12)}</td>
                  <td>
                    <strong>{fmt(result?.monthly)}</strong>
                  </td>
                  <td>{fmt(result?.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {model.gross && (
            <p>
              Total sales across surveyed outlets ·{" "}
              <strong>{fmt(model.gross.monthly)} KL/month</strong> ·{" "}
              {fmt(model.gross.total)} KL/year
            </p>
          )}
        </div>
      )}
      <div className="methodGuide">
        {model.methods.map(({ name, reason, calculation }) => (
          <div key={name}>
            <h3>{name}</h3>
            <p>{reason}</p>
            <strong>{calculation}</strong>
          </div>
        ))}
        <p>
          Fair share assumes equal demand even where road access is poor. The
          average is a planning benchmark. Calculations use unrounded values.
        </p>
      </div>
    </>
  );
}
