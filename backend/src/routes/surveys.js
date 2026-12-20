import { Router } from "express";
import { issue } from "@field/survey";
import { generateReport } from "../services/report.js";
import { saveSurvey } from "../services/storage.js";
const router = Router();
router.post("/", async (req, res) => {
  const data = req.body;
  try {
    const error = issue(data);
    if (error) return res.status(400).json({ error });
  } catch {
    return res.status(400).json({ error: "Invalid survey data" });
  }
  const id = crypto.randomUUID();
  const pdf = await generateReport(data, id);
  if (data.sample !== true) await saveSurvey(id, data, pdf);
  res
    .set("Cache-Control", "no-store")
    .attachment("survey-" + id + ".pdf")
    .send(pdf);
});
export default router;
