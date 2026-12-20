import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const { default: app } = await import("./index.js");
const port = Number(process.env.PORT || 4000);
app.listen(port, "127.0.0.1", (err) => {
  if (err) throw err;
  console.log("API listening on http://127.0.0.1:" + port);
});
