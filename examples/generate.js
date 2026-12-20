import { writeFile } from "node:fs/promises";
import { sampleSurvey } from "../frontend/src/services/sample.js";
import { generateReport } from "../backend/src/services/report.js";
import { area, issue } from "@field/survey";
const survey = sampleSurvey({ [area[1]]: "20 Dec 2026, 10:30 am" });
const point = (latitude, longitude) => ({
  latitude,
  longitude,
  source: "manual",
});
survey.includeArea = process.env.LIVE_AREAS === "1";
survey.geo = point("22.9920", "72.3810");
survey.ros[0].geo = point("22.9900", "72.3695");
survey.ros[1].geo = point("23.0150", "72.4208");
if (issue(survey)) throw Error(issue(survey));
await writeFile(
  new URL("Trading Area Survey.pdf", import.meta.url),
  await generateReport(survey, "DEMO-2026-12-20"),
);
