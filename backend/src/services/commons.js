import { distanceKm } from "@field/survey";
const headers = {
  "User-Agent":
    process.env.COMMONS_USER_AGENT ||
    "FieldCollection/1.0 (local field survey PDF generator)",
};
const endpoint = "https://commons.wikimedia.org/w/api.php?";
const cache = new Map();
async function query(params, signal) {
  const url =
    endpoint +
    new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: 2,
      ...params,
    });
  const hit = cache.get(url);
  if (hit?.expires > Date.now()) return hit.data;
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
  });
  if (!response.ok) throw Error("Commons search unavailable");
  const json = await response.json();
  if (json.error || !json.query) throw Error("Commons query failed");
  if (cache.size >= 60) cache.delete(cache.keys().next().value);
  cache.set(url, { expires: Date.now() + 900000, data: json.query });
  return json.query;
}
const fuel =
  /petrol|fuel (station|pump|outlet)|filling station|gas(oline)? station|service station|diesel pump|indian ?oil|bharat petroleum|hindustan petroleum|\b(iocl|bpcl|hpcl|cng)\b/i;
const normalize = (s) => s.toLowerCase().replaceAll("_", " ").trim();
export function matchCandidates(features, sites) {
  const matches = [];
  for (const s of sites) {
    if (/^File:[^|]{1,230}\.jpe?g$/i.test(s.commons))
      matches.push({ title: s.commons, outlet: s, linked: true });
  }
  const candidates = [];
  for (const f of features) {
    if (!/\.jpe?g$/i.test(f.title)) continue;
    if (fuel.test(normalize(f.title))) {
      const point = { latitude: f.lat, longitude: f.lon };
      const nearest = sites
        .filter(
          (s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude),
        )
        .map((s) => ({
          outlet: s,
          metres: Math.round(distanceKm(point, s) * 1000),
        }))
        .filter((m) => m.metres <= 120)
        .sort((a, b) => a.metres - b.metres)[0];
      if (nearest) {
        matches.push({ title: f.title, ...nearest });
        continue;
      }
    }
    if (f.dist <= 250)
      candidates.push({ title: f.title, metres: Math.round(f.dist) });
  }
  return [
    ...matches.sort((a, b) => (a.metres ?? -1) - (b.metres ?? -1)),
    ...candidates.sort((a, b) => a.metres - b.metres).slice(0, 15),
  ];
}
function plain(v) {
  return String(v || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
export function credit(page) {
  const info = page.imageinfo?.[0],
    meta = info?.extmetadata;
  if (info?.mime !== "image/jpeg" || !meta || !Number.isInteger(page.pageid))
    return;
  const license = meta.LicenseShortName?.value || "";
  if (!/^(CC0|Public domain|CC BY(-SA)? [1-4]\.\d)$/i.test(license)) return;
  const author = plain(meta.Artist?.value || meta.Credit?.value);
  if (!author || author.length > 130 || page.title.length > 145) return;
  const licenseUrl = meta.LicenseUrl?.value?.replace(/^http:/, "https:");
  if (
    /^CC BY/i.test(license) &&
    !/^https:\/\/creativecommons\.org\/licenses\/by(-sa)?\//.test(licenseUrl)
  )
    return;
  const url = info.thumburl || info.url;
  if (
    !/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//.test(url)
  )
    return;
  return {
    url,
    source: "https://commons.wikimedia.org/?curid=" + page.pageid,
    title: page.title.slice(5),
    author,
    license,
    licenseUrl: /^https:\/\/creativecommons\.org\//.test(licenseUrl)
      ? licenseUrl
      : undefined,
  };
}
async function download(url, signal) {
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    redirect: "error",
  });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/jpeg"))
    throw Error("No JPEG");
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > 350000) throw Error("Thumbnail too large");
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  if (bytes[0] !== 255 || bytes[1] !== 216) throw Error("Invalid image");
  return bytes;
}
async function search(row, signal, allow) {
  const geo = row.geo;
  const snap = row.nearby;
  const sites =
    snap?.latitude === geo.latitude && snap.longitude === geo.longitude
      ? snap.outlets
      : [];
  const radius =
    sites.length && [1000, 2000, 5000].includes(snap.radius)
      ? snap.radius + 120
      : 250;
  async function geosearch(point, metres, limit) {
    const gscoord =
      Number(point.latitude).toFixed(4) +
      "|" +
      Number(point.longitude).toFixed(4);
    const q = await query(
      {
        list: "geosearch",
        gsnamespace: 6,
        gscoord,
        gsradius: metres,
        gslimit: limit,
      },
      signal,
    );
    if (!Array.isArray(q.geosearch)) throw Error("Missing geotags");
    return q.geosearch;
  }
  const result = { photos: [], warnings: [], checked: sites.length };
  if (sites.some((s) => !Number.isFinite(s.latitude)))
    result.warnings.push(
      "Repeat the nearby search to obtain coordinates for older outlet records.",
    );
  let features = [];
  try {
    features = await geosearch(geo, radius, 500);
    if (features.length === 500 && sites.length) {
      const reach = Math.max(...features.map((f) => f.dist));
      const outside = sites.filter(
        (s) =>
          Number.isFinite(s.latitude) &&
          Number.isFinite(s.longitude) &&
          s.metres + 120 > reach &&
          !s.commons,
      );
      const seen = new Set(features.map((f) => f.title));
      for (const outlet of outside) {
        if (signal.aborted) {
          result.warnings.push("Some outlet checks timed out.");
          break;
        }
        try {
          const more = await geosearch(outlet, 125, 100);
          for (const f of more) {
            if (seen.has(f.title)) continue;
            seen.add(f.title);
            features.push({
              ...f,
              dist: Math.round(
                distanceKm(geo, { latitude: f.lat, longitude: f.lon }) * 1000,
              ),
            });
          }
          if (more.length === 100)
            result.warnings.push("Dense areas may have additional photos.");
        } catch {
          result.warnings.push("Some outlet photo searches failed.");
        }
      }
    }
  } catch {
    result.warnings.push("Public photo search unavailable.");
  }
  const candidates = matchCandidates(features, sites);
  const titles = [...new Set(candidates.map((c) => c.title))];
  const credits = new Map();
  for (let i = 0; i < titles.length; i += 35) {
    try {
      const q = await query(
        {
          titles: titles.slice(i, i + 35).join("|"),
          prop: "imageinfo",
          iiprop: "url|extmetadata|mime",
          iiextmetadatafilter: "Artist|Credit|LicenseShortName|LicenseUrl",
          iiurlwidth: 500,
        },
        signal,
      );
      for (const p of q.pages) {
        const c = credit(p);
        if (c) credits.set(normalize(p.title), c);
      }
    } catch {
      result.warnings.push("Some photo credits could not be checked.");
      break;
    }
  }
  const used = new Set();
  let area = 0;
  const selected = [];
  for (const item of candidates) {
    const c = credits.get(normalize(item.title));
    if (
      !c ||
      used.has(c.source) ||
      (item.outlet ? used.has(item.outlet) : area >= 6)
    )
      continue;
    used.add(c.source);
    if (item.outlet) used.add(item.outlet);
    else area++;
    selected.push({
      ...c,
      metres: item.metres,
      linked: item.linked,
      outletIndex: sites.indexOf(item.outlet),
      outlet: item.outlet?.name,
      fromCentre: item.outlet?.metres,
    });
  }
  // Give area images a chance even when many outlet photos are available.
  selected.sort((a, b) => Number(!!a.outlet) - Number(!!b.outlet));
  area = 0;
  for (let i = 0; i < selected.length; i += 2) {
    const batch = selected.slice(i, i + 2).filter((p) => p.outlet || area < 4);
    const buffers = await Promise.all(
      batch.map((p) => download(p.url, signal).catch(() => null)),
    );
    for (const [index, p] of batch.entries()) {
      if (!p.outlet && area >= 4) continue;
      const bytes = buffers[index];
      if (bytes && allow(bytes.length)) {
        result.photos.push({ ...p, bytes });
        if (!p.outlet) area++;
      } else if (p.outlet) result.photos.push(p);
      if (!bytes)
        result.warnings.push("Some previews could not be downloaded.");
      else if (result.photos.at(-1)?.bytes !== bytes)
        result.warnings.push("Report size limit reached for public images.");
    }
    if (signal.aborted) {
      result.warnings.push("Search time limit reached.");
      break;
    }
  }
  result.warnings = [...new Set(result.warnings)];
  return result;
}
export async function publicPhotos(d) {
  const results = new Map();
  if (d.includePublicPhotos !== true) return results;
  const signal = AbortSignal.timeout(24000);
  const queue = [d, ...d.ros].filter((r) => r.geo);
  let budget =
    3900000 -
    [d, ...d.ros]
      .flatMap((r) => r.photos || [])
      .reduce((s, v) => s + v.length * 0.75, 0);
  function allow(n) {
    if (n > budget) return false;
    budget -= n;
    return true;
  }
  async function worker() {
    while (queue.length) {
      const row = queue.shift();
      try {
        results.set(row, await search(row, signal, allow));
      } catch {
        results.set(row, {
          photos: [],
          warnings: ["Public photo search unavailable."],
        });
      }
    }
  }
  await Promise.all([worker(), worker()]);
  return results;
}
