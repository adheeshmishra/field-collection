import lookup from "./routes/nearby.js";
import express from "express";
import cors from "cors";
import { maxBytes } from "@field/survey";
import surveys from "./routes/surveys.js";
const app = express();
const origins = (
  process.env.FRONTEND_URL ||
  (process.env.VERCEL ? "" : "http://127.0.0.1:4173,http://localhost:4173")
)
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""));
app.use((req, res, next) => {
  if (req.headers.origin && !origins.includes(req.headers.origin))
    return res.sendStatus(403);
  next();
});
app.use(cors({ origin: origins, methods: ["GET", "POST"] }));
app.get("/api/health", (_, res) =>
  res.json({
    status: "ok",
    storage: process.env.BLOB_READ_WRITE_TOKEN
      ? "blob"
      : process.env.VERCEL
        ? "unconfigured"
        : "local",
  }),
);
app.post("/api/nearby", express.json({ limit: "2kb" }), lookup);
app.use("/api/surveys", express.json({ limit: maxBytes }), surveys);
app.use((error, req, res, next) => {
  if (error.status === 413)
    return res.status(413).json({ error: "Survey exceeds upload limit." });
  if (error.status === 400)
    return res.status(400).json({ error: "Invalid JSON." });
  console.error(error.message);
  res.status(500).json({
    error:
      "Could not generate or save the report. Check backend storage and images.",
  });
});
export default app;
