import React from "react";
import { createRoot } from "react-dom/client";
import { get } from "idb-keyval";
import App from "./App";
import { migrate } from "./services/drafts";
const draft = awaitDraft();
async function awaitDraft() {
  try {
    return await get(localStorage.active || "none");
  } catch {
    return null;
  }
}
draft.then((item) =>
  createRoot(document.querySelector("#root")).render(
    <App initial={item ? migrate(item) : undefined} />,
  ),
);
