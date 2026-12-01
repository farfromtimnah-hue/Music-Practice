import { useEffect, useState } from "react";
import { applyUpdate, onUpdateReady } from "../songbook/registerSw.js";
import "./harmony.css";

/* A small glass card: "New version ready", with an Update button. It shows
   only when a new version has been downloaded and is waiting. Nothing changes
   until Update is pressed. */
export default function UpdateCard() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => onUpdateReady(setReady), []);
  if (!ready) return null;
  return (
    <div className="hy-update" role="status" data-hy="update">
      <p>New version ready</p>
      <button type="button" className="hy-btn is-main" disabled={busy} onClick={() => { setBusy(true); applyUpdate(); }}>
        {busy ? "Updating…" : "Update"}
      </button>
    </div>
  );
}
