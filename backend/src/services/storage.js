import { put } from "@vercel/blob";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
export async function saveSurvey(id, data, pdf) {
  const files = [
    [id + ".json", JSON.stringify(data), "application/json"],
    [id + ".pdf", pdf, "application/pdf"],
  ];
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    for (const [name, body, contentType] of files)
      await put("surveys/" + name, body, { access: "private", contentType });
    return;
  }
  if (process.env.VERCEL) throw Error("Private Blob storage missing");
  const dir = resolve(process.env.RECORDS_DIR || "../records");
  await mkdir(dir, { recursive: true });
  for (const [name, body] of files)
    await writeFile(resolve(dir, name), body, { flag: "wx", mode: 0o600 });
}
