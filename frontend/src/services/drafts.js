// Migrate older label-keyed drafts without changing surveyor-entered company names.
export function migrate(draft) {
  const legacy = "Nayara ";
  const map = (row) => {
    const next = { ...row };
    for (const key of Object.keys(row)) {
      if (!key.includes(legacy)) continue;
      let name = key
        .replace(legacy + "district", "District")
        .replace(legacy + "price", "retail price");
      if (name !== key) {
        next[name] ??= row[key];
        delete next[key];
      }
    }
    if (row["GPS coordinates"] && !row.geo) {
      const [latitude, longitude] = row["GPS coordinates"]
        .split(",")
        .map((s) => s.trim());
      next.geo = { latitude, longitude, source: "manual" };
      delete next["GPS coordinates"];
    }
    return next;
  };
  return { ...map(draft), ros: draft.ros.map(map) };
}
