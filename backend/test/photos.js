import test from "node:test";
import assert from "node:assert/strict";
import {
  credit,
  matchCandidates,
  publicPhotos,
} from "../src/services/commons.js";
import { photographs } from "../src/services/pdf/photos.js";
import { issue } from "@field/survey";
import { sampleSurvey } from "../../frontend/src/services/sample.js";
const point = { latitude: 19, longitude: 73 };
const outlet = { ...point, name: "Fuel Co", metres: 500 };
const feature = (title, dist = 400) => ({
  title: "File:" + title + ".jpg",
  dist,
  lat: 19,
  lon: 73,
});
function page(title, pageid) {
  return {
    pageid,
    title,
    imageinfo: [
      {
        mime: "image/jpeg",
        thumburl: "https://upload.wikimedia.org/wikipedia/commons/test.jpg",
        extmetadata: {
          LicenseShortName: { value: "CC BY-SA 4.0" },
          LicenseUrl: {
            value: "https://creativecommons.org/licenses/by-sa/4.0/",
          },
          Artist: { value: "<b>Author</b>" },
        },
      },
    ],
  };
}
test("public metadata requires reusable licences, safe thumbnails and credits", () => {
  const p = page("File:Example.jpg", 1);
  assert.equal(credit(p).author, "Author");
  p.imageinfo[0].thumburl = "https://example.org/photo.jpg";
  assert.equal(credit(p), undefined);
  const q = page("File:Example.jpg", 2);
  delete q.imageinfo[0].extmetadata.LicenseShortName;
  assert.equal(credit(q), undefined);
});
test("outlet matches require mapped files or proximity and fuel context", () => {
  const linked = { ...outlet, commons: "File:Mapped pump.jpg" };
  const matches = matchCandidates(
    [
      feature("School"),
      feature("Petrol Station"),
      { ...feature("Fuel pump"), lat: 20 },
      feature("Shops", 20),
    ],
    [linked],
  );
  assert.equal(matches.length, 3);
  assert.equal(matches[0].linked, true);
  assert.equal(matches[1].outlet, linked);
  assert.equal(matches[2].outlet, undefined);
});
test("four area photos plus a separate matched outlet, without sharing field images", async (t) => {
  const survey = {
    geo: point,
    ros: [],
    includePublicPhotos: true,
    photos: ["private-field-photo"],
    nearby: { ...point, radius: 2000, outlets: [outlet] },
  };
  const features = [
    feature("Petrol Station"),
    ...Array.from({ length: 8 }, (_, i) => feature("View" + i, i * 10)),
  ];
  const calls = t.mock.method(globalThis, "fetch", async (url) => {
    assert.ok(!url.includes("private-field-photo"));
    if (url.includes("geosearch"))
      return Response.json({ query: { geosearch: features } });
    if (url.includes("imageinfo"))
      return Response.json({
        query: { pages: features.map((f, i) => page(f.title, i)) },
      });
    return new Response(new Uint8Array([255, 216, 255, 217]), {
      headers: { "content-type": "image/jpeg" },
    });
  });
  const photos = (await publicPhotos(survey)).get(survey).photos;
  assert.equal(photos.filter((p) => !p.outlet).length, 4);
  assert.equal(photos.filter((p) => p.outlet).length, 1);
  assert.equal(photos.find((p) => p.outlet).outletIndex, 0);
  const n = calls.mock.callCount();
  await publicPhotos({ ...survey, includePublicPhotos: false });
  assert.equal(calls.mock.callCount(), n);
});
test("provider failure is reported without failing the survey", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 503 }),
  );
  const d = {
    geo: { ...point, latitude: 18 },
    ros: [],
    includePublicPhotos: true,
  };
  assert.match(
    (await publicPhotos(d)).get(d).warnings.join(" "),
    /unavailable/,
  );
});
test("camera, uploaded files and old records use distinct source labels", () => {
  const d = sampleSurvey({ geo: point });
  d.photos = Array(2).fill("data:image/jpeg;base64,AA==");
  d.photoSources = ["camera", "upload"];
  assert.equal(issue(d), undefined);
  const labels = [];
  const layout = {
    page() {},
    note() {},
    box() {},
    doc: { image() {} },
    text(v) {
      labels.push(v);
    },
  };
  photographs(layout, d, "Proposed site");
  assert.ok(
    labels.includes("CAMERA CAPTURE") && labels.includes("FILE UPLOAD"),
  );
  d.photoSources = ["camera", "public"];
  assert.match(issue(d), /photo sources/);
  delete d.photoSources;
  labels.length = 0;
  photographs(layout, d, "Proposed site");
  assert.ok(!labels.includes("CAMERA CAPTURE"));
});

test("removal and reordering preserve original sources and times", async () => {
  const { keepPhotos } = await import("../../frontend/src/services/photos.js");
  const r = {
    photos: ["a", "b", "c"],
    photoDates: [1, 2, 3],
    photoSources: ["camera", "upload", "camera"],
  };
  assert.deepEqual(keepPhotos(r, [2, 1]), {
    photos: ["c", "b"],
    photoDates: [3, 2],
    photoSources: ["camera", "upload"],
  });
});
test("high-density searches also inspect distant fuel points", async (t) => {
  const geo = { latitude: 19.1, longitude: 73 };
  const d = {
    geo,
    ros: [],
    includePublicPhotos: true,
    nearby: {
      ...geo,
      radius: 2000,
      outlets: [{ ...outlet, latitude: 19.11, metres: 1112 }],
    },
  };
  const calls = t.mock.method(globalThis, "fetch", async (url) => {
    const p = new URL(url).searchParams;
    if (p.get("gsradius") === "125")
      return Response.json({ query: { geosearch: [] } });
    return Response.json({
      query: {
        geosearch: Array(500).fill({ title: "File:local.png", dist: 100 }),
      },
    });
  });
  await publicPhotos(d);
  assert.equal(calls.mock.callCount(), 2);
});
