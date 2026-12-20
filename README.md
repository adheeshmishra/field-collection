# Field Collection

Use Node 22.8+ and npm from the repository root.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:4173. Vite forwards /api to Express on port 4000. Keep the same browser and origin to access existing IndexedDB drafts. The local API stores submitted surveys and PDFs under records/. Use HTTPS or localhost for location permission. Location is requested only when the surveyor clicks Capture GPS.

| Workspace | Purpose | Separate development command |
| --- | --- | --- |
| frontend | Vite, React, survey components and browser services | npm run dev -w frontend |
| backend | Express routes, PDF rendering and storage | npm run dev -w backend |
| packages/survey | Shared fields, validation and calculations | Imported by both apps |

Run `npm test` for validation and PDF tests and `npm run build` to build frontend/dist. The API runs directly from JavaScript. To override local settings, copy the relevant .env.example to .env inside its workspace. Restart after changing environment variables.

## Two Vercel projects

1. Push the whole repository with its root package-lock.json to a private Git provider. Import the same repository twice. In both projects enable **Include source files outside of the Root Directory in the Build Step** for packages/survey. Use Node 22.x and the default npm install settings.
2. Set the API project's root to **backend**, choose Express, and leave build and output overrides unset. Vercel loads src/index.js. Connect a **private** Vercel Blob store to this project and confirm BLOB_READ_WRITE_TOKEN is injected. Only the backend needs this secret. Set FRONTEND_URL to the exact frontend origin including https, with comma-separated origins if needed.
3. Set the web project's root to **frontend**, choose Vite, build with npm run build and use dist as output. Set VITE_API_URL to the API origin including https, without /api. Redeploy both projects after configuring their URLs.
4. Check GET /api/health on the backend for storage set to blob. Submit a synthetic survey from the frontend and verify the PDF download and matching JSON and PDF in private storage. Configure preview origins separately if needed.

The client compresses new photos and limits the JSON upload to 4.3 MB. Existing photo-heavy drafts may need smaller photos. Deployed submissions require Blob storage. No location tracking runs in the background. Manual coordinate changes remove device accuracy and timestamp.

Before collecting real location, photo or signature data, add user authentication and access controls, and establish retention and consent procedures. The origin allowlist only restricts browser access. The API has no user authentication.

## Nearby activity

On Proposed site or Retail outlets, capture GPS or enter coordinates, select 1, 2 or 5 km and click Search nearby. The browser posts latitude, longitude and radius in metres to /api/nearby. No search runs on typing. Successful lookups attach a dated summary, all returned fuel points and up to five nearby developments to the draft and PDF. Remove the snapshot with Remove from report. Changing GPS clears the corresponding snapshot.

The API rounds coordinates to four decimal places and requests mapped fuel stations and construction, proposed or planned features from public Overpass servers (overpass-api.de and overpass.private.coffee). Within the India bounding box, Esri's OpenStreetMap Asia layers provide a limited fallback covering point amenities, roads and land use. Each fallback layer is limited to 150 features. Distances are straight-line estimates to points or feature bounding-box centres. Data comes from OpenStreetMap contributors under ODbL. Verify coverage and status locally before relying on it.

Successful lookups are cached in memory for ten minutes and may be evicted earlier. Set OVERPASS_URL in the backend environment to use only your own Overpass interpreter instead of the public services. Use dedicated infrastructure for high traffic.

Sample surveys show a temporary marker until the first edit, including location entry. They remain previews after editing. Only Review & submit offers the sample PDF download. Use My surveys → New survey for real submissions.


## Survey reports

Review & submit lets you select the trading area reference (default RO 1). This controls GPS bands and the reference-company group. The separate retail price reference flag is set per outlet. Manually entered road distances stay in the profile. The interactive map loads OpenStreetMap tiles by default. Distance and company filters only affect the on-screen view.

The PDF includes bookmarks, recorded sales comparisons, a 19-amenity matrix, outlet strength and switching scenarios, location bands and a field appendix. Distances use the Haversine formula. Equal volumes share a rank. Unknown GPS positions remain separate. Percentages with zero denominators are omitted. Photo timestamps are upload times. For sample reports the declaration and signature are excluded.

The proposed site centres the primary (0–15 km) and secondary (>15–50 km) maps. The map loads driver and project examples automatically from the 50 km lookup using rounded coordinates. Review & submit includes the lookup toggle and field observations. Overpass searches selected OSM tags. Esri Asia fallback samples up to 150 features per query in India. Results are cached in memory for ten minutes. Features may be incomplete or include multiple parts of a site. Project examples group matching names, status and detail. Verify projects locally. The PDF uses linked static maps. Set LIVE_AREAS=1 for live lookups in the example.

Run `node examples/generate.js` to recreate the synthetic two-outlet PDF without touching submitted records.


## Photographs

Use Capture picture on Proposed site or Retail outlets to take a live picture on localhost or HTTPS. Upload photo accepts existing images. Four field photographs are allowed per location. Camera frames are tagged at capture and uploaded files at selection. These labels describe how each file entered the app and do not certify authenticity.

Review & submit includes an optional public photo search, enabled by default in the UI. The server sends rounded coordinates and Commons file references to Wikimedia Commons at report generation. Field images, signatures and survey names are never sent to Commons. Set COMMONS_USER_AGENT to an identifying application name with a support contact before production.

Reports can include four reusable JPEGs geotagged within 250 m per location. Saved nearby fuel points are checked for a mapped Commons file or a fuel-related photo title within 120 m. A maximum of one photo per matching fuel point appears in a separate section. Verify possible matches in the field. Rerun nearby searches saved before this feature to supply outlet coordinates. The PDF includes authors, titles, sources and licence links. Coverage depends on metadata, availability, PDF size and the lookup time budget. Public photos are fetched during generation and embedded in the PDF, not the draft.

### Proposed site sales estimate

The Review & Submit screen and PDF use the same calculation in `packages/survey/forecast.js`. Add mapped outlets to the survey and enter annual sales. Set the primary travel direction, access and extra round-trip distances at the proposed site. Estimate each outlet’s shared corridor percentage and directional split from field observations. The free-text placement field is descriptive. No routing service infers legal turns.

This is an uncalibrated adaptation of [retail gravity modelling](https://pro.arcgis.com/en/pro-app/2.6/tool-reference/business-analyst/huff-model-calibration.htm). Each surveyed outlet anchors its own annual sales pool. The distance weight is 1 / (1 + (km / scale)²), with an illustrative 3 km scale. Entered distances take priority over straight-line GPS separation. For each direction multiply the distance weight including detours by relative site attractiveness (default 1), or use zero for blocked access. Divide that weight by itself plus 1 for the incumbent and the sum of other competitors’ GPS distance weights from that incumbent times their shared traffic fractions. Missing GPS pairs contribute no extra competition and may bias results upward.

Average by directional split and multiply by shared corridor fraction. Apply this fraction to MS and non-captive HSD, then sum across outlets. The monthly figure divides annual volume by 12. This assumes stable existing demand. It omits market growth, seasonal variation and unobserved outlets. To calibrate, collect customer origins, directional counts, actual access distances and comparable opening sales. Fit scale and attractiveness against historical openings and evaluate on separate sites before relying on projections.

### Switching scenario

With complete factors, multiply each road share by (100 − strength points) / 100 before applying it to eligible fuel sales. Canopy, credit availability and automation receive 10, 30 and 10 points for Yes. Positive credit sales imply credit when availability is blank. Area receives 30 × min(1, frontage × depth / benchmark), default benchmark 1,800 m². Reviews earn 4 points per star using Google first and CSS second. If any eligible outlet lacks a score, the whole forecast stays in road-only preview. The switching fraction is a scenario assumption. It has no empirical calibration. Traffic counts are paused in entry, sample data, validation and reporting.

### Fair share and comparison

Method A estimates sales diverted from surveyed outlets using proximity, road access and the facility score. Method B divides total surveyed annual MS and HSD (including captive diesel) by the surveyed outlet count plus one proposed outlet. Both use the full survey across zones. Monthly figures divide annual volumes by 12. The 50/50 average is computed from unrounded values only when both methods cover all surveyed outlets. A partial or road-only preview never enters this average.
