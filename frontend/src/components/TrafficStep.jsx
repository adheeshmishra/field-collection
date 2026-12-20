import React from "react";
import { Car } from "lucide-react";
import { roles, times, vehicles, periods } from "@field/survey";
import Card from "./Card";
export default function TrafficStep({ grid, field }) {
  return (
    <>
      <Card icon={Car} title="Traffic & turn-in count">
        {grid(roles)}
        {grid(times)}
      </Card>
      {vehicles.map((v, i) => (
        <Card key={v} title={v} icon={Car}>
          {periods.map((p, j) => (
            <div key={p}>
              <h3>{p} hours</h3>
              <div className="four">
                {[
                  "Top traffic",
                  "Top turn-ins",
                  "Poor traffic",
                  "Poor turn-ins",
                ].map((l, k) => field(i + "-" + (4 * j + k), false, l))}
              </div>
            </div>
          ))}
          {field(v, false, "Remarks")}
        </Card>
      ))}
    </>
  );
}
