import test from "node:test";
import assert from "node:assert/strict";

// Leaflet checks browser features at import. No map or layer is mounted here.
test("zone zoom works without an attached circle", async (t) => {
  globalThis.window = { screen: {}, devicePixelRatio: 1 };
  globalThis.document = {
    documentElement: { style: {} },
    createElement: () => ({ style: {}, getContext: () => null }),
    addEventListener: () => {},
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const { zoneBounds } = await import("../src/services/mapBounds.js");
  for (const km of [15, 50]) {
    const center = [22.992, 72.381];
    const bounds = zoneBounds(center, km);
    assert.ok(bounds.isValid() && bounds.contains(center));
    assert.ok(
      Math.abs(
        bounds.getCenter().distanceTo([bounds.getNorth(), center[1]]) / 1000 -
          km,
      ) < 0.1,
    );
  }
});
