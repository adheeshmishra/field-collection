import test from "node:test";
import assert from "node:assert/strict";
import { places, nearby } from "../src/services/nearby.js";
const node = (id, lat, tags) => ({ type: "node", id, lat, lon: 72, tags });
const elements = [
  node(1, 23.007, { amenity: "fuel", name: "Far" }),
  node(2, 23.001, { amenity: "fuel", brand: "Near" }),
  node(3, 23.03, { amenity: "fuel" }),
  node(4, 23.003, { "proposed:amenity": "fuel" }),
  {
    type: "way",
    id: 5,
    center: { lat: 23.002, lon: 72 },
    tags: { highway: "construction", construction: "primary" },
  },
];
test("nearby sorts by distance, filters by radius and separates planned sites", () => {
  const results = places(elements, 23, 72, 1000);
  assert.deepEqual(
    results.outlets.map((x) => x.name),
    ["Near", "Far"],
  );
  assert.equal(results.outlets[0].metres, 111);
  assert.deepEqual(
    results.developments.map((x) => x.status),
    ["Under construction", "Proposed"],
  );
  assert.match(results.developments[0].url, /way\/5$/);
});
test("a successful query is reused and provider errors are not empty results", async (t) => {
  const call = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ elements }),
  );
  const a = await nearby(23, 72, 1000);
  assert.equal(a.outlets.length, 2);
  assert.deepEqual(await nearby(23, 72, 1000), a);
  assert.equal(call.mock.callCount(), 1);
  call.mock.mockImplementation(async () => new Response("", { status: 503 }));
  await assert.rejects(nearby(23, 72, 2000), /unavailable/);
});
test("Asia fallback handles line features and partial outages", async (t) => {
  const { asiaFallback } = await import("../src/services/asia.js");
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("Landuse")) return new Response("", { status: 500 });
    if (url.includes("Highways"))
      return Response.json({
        features: [
          {
            attributes: { objectid: 9, highway: "proposed", name: "Ring Road" },
            geometry: {
              paths: [
                [
                  [72, 23],
                  [72, 23.004],
                ],
              ],
            },
          },
        ],
      });
    return Response.json({
      features: [
        {
          attributes: { objectid: 10, amenity: "fuel", brand: "Sample" },
          geometry: { x: 72, y: 23.001 },
        },
      ],
    });
  });
  const { elements, unavailable } = await asiaFallback(23, 72, 2000);
  assert.deepEqual(unavailable, ["Landuse"]);
  const result = places(elements, 23, 72, 2000);
  assert.equal(result.developments[0].metres, 222);
  assert.equal(result.outlets[0].name, "Sample");
});
