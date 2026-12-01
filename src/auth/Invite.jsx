import { useState, useEffect } from "react";
import { inviteInfo, inviteSend, inviteVerify, inviteRegister } from "./api.js";
import { EnrollFlow } from "./EnrollSteps.jsx";
import Stage from "../harmony/Stage.jsx";

// Opened from a link the teacher texted (#/invite/<token>). No sign-in: the token in the URL
// identifies ONE row, and the phone number on file never reaches this page. The Worker texts it.
export default function Invite({ token, onExit }) {
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    inviteInfo(token).then(setInfo).catch((e) => setErr(e.message));
  }, [token]);

  const send = async () => {
    setBusy(true); setErr("");
    try { await inviteSend(token); setSent(true); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const driver = {
    verify: (code) => inviteVerify(token, code),
    register: (options) => inviteRegister(token, options),
    resend: () => inviteSend(token),
  };

  return (
    <Stage tall label="Set up this device">
      {!info && !err && <p className="hy-status" role="status">Loading…</p>}
      {!info && err && <>
        <p className="hy-err" role="alert">{err}</p>
        <button type="button" className="hy-btn" onClick={onExit}>Go to the app</button>
      </>}
      {info && !sent && <>
        <h1 className="hy-h1" data-hy="invite-hi">Hi, {info.name}</h1>
        <p className="hy-note">
          Let's set up this device so {info.name} can sign in with Face ID / Touch ID. No PIN.
          We'll text a 6-digit code to the number your teacher has on file.
        </p>
        <p className="hy-err" role="status">{err}</p>
        <button type="button" className="hy-btn is-main" disabled={busy} onClick={send}>{busy ? "Sending…" : "Send code"}</button>
      </>}
      {info && sent && <EnrollFlow driver={driver} name={info.name} onDone={onExit} onLater={onExit}
        doneText={`${info.name} can now open the app on this device, tap their name, and sign in with Face ID / Touch ID / passcode.`} />}
    </Stage>
  );
}
