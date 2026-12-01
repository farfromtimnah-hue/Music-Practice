import { useId, useState } from "react";
import { Tick } from "../harmony/Stage.jsx";

// Shared by the teacher-present flow (StudentsAdmin) and the invite page (Invite):
// enter the SMS code -> save the passkey on THIS device -> done. The two callers differ only
// in the `driver` they pass in (which API routes the three calls go to).
// The look is in src/harmony/harmony.css (the hy- names).

/**
 * driver = { verify(code?) -> creation options, register(options), resend() }
 * Props: name, onDone(), onLater() (the "Finish later" exit), doneText,
 * Heading (the heading tag: "h1" on a page of its own, "h2" inside a sheet that has a title).
 */
export function EnrollFlow({ driver, name, onDone, onLater, doneText, Heading = "h1" }) {
  const [phase, setPhase] = useState("code");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const codeId = useId();

  const run = async (fn) => {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const finish = async (options) => { await driver.register(options); setPhase("done"); };
  const submit = () => run(async () => finish(await driver.verify(code.trim())));
  // If the Face ID sheet was dismissed the code is already accepted; ask for a fresh challenge, not a new text.
  const retry = () => run(async () => finish(await driver.verify()));
  const resend = () => run(async () => { await driver.resend(); setErr("New code sent."); });

  if (phase === "done") return (
    <>
      <Heading className="hy-h1 hy-ok" data-hy="enroll-done"><Tick />{name} is set up</Heading>
      <p className="hy-note">{doneText || `From now on ${name} taps their name on this iPad and signs in with Face ID / Touch ID / passcode. No code or PIN.`}</p>
      <button type="button" className="hy-btn is-main" onClick={onDone}>Done</button>
    </>
  );

  return (
    <>
      <Heading className="hy-h1">Code sent for {name}</Heading>
      <p className="hy-note">Enter the 6-digit code from the text message. Then this device will ask for Face ID / Touch ID / passcode to save {name}'s passkey.</p>
      <label className="hy-lbl" htmlFor={codeId} style={{ marginTop: 14 }}>6-digit code</label>
      <input id={codeId} className="hy-input hy-code" style={{ marginTop: 0 }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••"
        value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
      <p className="hy-err" role="status">{err}</p>
      <button type="button" className="hy-btn is-main" disabled={busy || code.length < 6} onClick={submit}>{busy ? "Working…" : "Verify & set up passkey"}</button>
      <button type="button" className="hy-btn" disabled={busy} onClick={retry}>Code already accepted? Retry passkey</button>
      <button type="button" className="hy-btn" disabled={busy} onClick={resend}>Send a new code</button>
      {onLater && <button type="button" className="hy-btn is-quiet" onClick={onLater}>Finish later</button>}
    </>
  );
}
