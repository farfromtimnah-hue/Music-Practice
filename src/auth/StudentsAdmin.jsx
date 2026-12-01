import { useState, useEffect, useCallback, useId } from "react";
import {
  hasTeacherAuth, listStudents, createStudent, resendCode, removeStudent,
  issueInvite, inviteLink, verifyCode, registerPasskey, ApiError,
} from "./api.js";
import { EnrollFlow } from "./EnrollSteps.jsx";
import PhoneInput from "./PhoneInput.jsx";
import { Mark, Tick } from "../harmony/Stage.jsx";

// Teacher-only: roster, Add Student, Remove Student.
// Two ways to enroll: (1) send an invite LINK the parent opens on the student's own device, or
// (2) hold the student's device and do it on the spot (teacher-present).
// The look is in src/harmony/harmony.css (the hy- names).
//
// Props
// - onRosterChange(): the sign in list should be read again
// - Frame: draws the screen's title and its one top button around the content.
//   ({ title, action: { label, onClick }, children }). src/harmony/StudentsSheet.jsx gives the dark sheet.
// - onClose(): the list's top button (Back to menu)
// - footer: extra content under the list (the "This device" note and Sign out)

const INSTRUMENTS = [["guitar", "🎸 Guitar"], ["bass", "🎸 Bass"], ["keys", "🎹 Keys"]];
const INSTRUMENT_WORD = { guitar: "Guitar", bass: "Bass", keys: "Keys" };
const EMPTY = { name: "", instrument: "guitar", phone: "", role: "student" };
const fmtExp = (iso) => new Date(iso).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
const linkLive = (s) => s.invite_token && s.invite_expires_at && Date.parse(s.invite_expires_at) > Date.now();

const PlainFrame = ({ title, action, children }) => (
  <>
    <h2 className="hy-h1">{title}</h2>
    {children}
    {action && <button type="button" className="hy-btn is-quiet" onClick={action.onClick}>{action.label}</button>}
  </>
);

export default function StudentsAdmin({ onRosterChange, Frame = PlainFrame, onClose, footer }) {
  const [pinOk, setPinOk] = useState(hasTeacherAuth());
  const [students, setStudents] = useState(null);
  const [err, setErr] = useState("");
  const [mode, setMode] = useState("list"); // list | form | invite | enroll
  const [form, setForm] = useState(EMPTY);
  const [current, setCurrent] = useState(null); // { id, name, token, expires }
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [copied, setCopied] = useState(false);
  const nameId = useId();
  const phoneId = useId();

  const refresh = useCallback(async () => {
    try { setStudents(await listStudents()); setErr(""); }
    catch (e) {
      if (e instanceof ApiError && e.status === 401) setPinOk(false);
      else setErr(e.message);
    }
  }, []);
  useEffect(() => { if (pinOk) refresh(); }, [pinOk, refresh]);

  const run = async (fn) => {
    setBusy(true); setErr("");
    try { await fn(); }
    catch (e) { if (e instanceof ApiError && e.status === 401) setPinOk(false); setErr(e.message); }
    finally { setBusy(false); }
  };
  const changed = () => { refresh(); if (onRosterChange) onRosterChange(); };
  const back = () => { setMode("list"); setErr(""); setCopied(false); };
  const close = onClose ? { label: "Back to menu", onClick: onClose } : null;

  // PIN retired 2026-10-12. A teacher reaches this screen only via a signed-in passkey
  // session (hasTeacherAuth() checks the token, not a PIN). If that session expired,
  // the fix is signing in again on the name screen, not typing a PIN here.
  if (!pinOk) return (
    <Frame title="View Students" action={close}>
      <p className="hy-note" role="alert" data-hy="expired">Your teacher sign-in expired. Go back and sign in again with Face ID / Touch ID.</p>
      <p className="hy-err">{err}</p>
      {footer}
    </Frame>
  );

  // Create the row; `invite` = no text now, just a link to send. Otherwise text the code now.
  const create = (invite) => run(async () => {
    const r = await createStudent({ ...form, mode: invite ? "invite" : undefined });
    setCurrent({ id: r.student.id, name: r.student.name, token: r.invite_token, expires: r.invite_expires_at });
    setMode(invite ? "invite" : "enroll"); changed();
  });
  const showLink = (s) => run(async () => {
    const t = linkLive(s) ? { invite_token: s.invite_token, invite_expires_at: s.invite_expires_at } : await issueInvite(s.id);
    setCurrent({ id: s.id, name: s.name, token: t.invite_token, expires: t.invite_expires_at });
    setCopied(false); setMode("invite"); changed();
  });
  const startHere = (s) => run(async () => {
    await resendCode(s.id);
    setCurrent({ id: s.id, name: s.name }); setMode("enroll");
  });

  if (mode === "form") {
    const teacherRow = form.role === "teacher";
    const ready = !busy && form.name.trim() && form.phone.trim();
    return (
      <Frame title="Add Student" action={{ label: "Cancel", onClick: back }}>
        <div className="hy-field"><label className="hy-lbl" htmlFor={nameId}>Name</label>
          <input id={nameId} className="hy-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoCapitalize="words" autoComplete="off" /></div>
        <div className="hy-field" role="group" aria-label="Instrument"><span className="hy-lbl">Instrument</span>
          <div className="hy-seg">{INSTRUMENTS.map(([v, l]) =>
            <button key={v} type="button" className={"hy-btn" + (form.instrument === v ? " is-on" : "")} aria-pressed={form.instrument === v}
              onClick={() => setForm({ ...form, instrument: v })}>{l}</button>)}</div></div>
        <div className="hy-field"><label className="hy-lbl" htmlFor={phoneId}>Parent's mobile number</label>
          <PhoneInput id={phoneId} className="hy-input" placeholder="(813) 555-0123 or +55…" value={form.phone}
            onChange={(phone) => setForm({ ...form, phone })} /></div>
        <button type="button" className={"hy-btn" + (teacherRow ? " is-on" : "")} style={{ marginTop: 0 }} aria-pressed={teacherRow}
          onClick={() => setForm({ ...form, role: teacherRow ? "student" : "teacher" })}>
          {teacherRow ? <><Tick />Teacher / admin account (not shown to students)</> : "Make this the teacher / admin account"}</button>
        <p className="hy-err" role="status">{err}</p>
        <button type="button" className="hy-btn is-main" disabled={!ready} onClick={() => create(true)}>{busy ? "Working…" : "Create invite link"}</button>
        <p className="hy-note">You get a link to text to the parent. They open it on the student's own device, tap Send code, and set up the passkey there. Nothing is texted until they do.</p>
        <button type="button" className="hy-btn" disabled={!ready} onClick={() => create(false)}>I'm holding their device. Text the code now</button>
      </Frame>
    );
  }

  if (mode === "invite") {
    const link = inviteLink(current.token);
    const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); } catch (e) { setErr("Press and hold the link to copy it."); } };
    const text = `Hi! Open this on ${current.name}'s own device to set up sign-in for Harmony and Theory: ${link}`;
    return (
      <Frame title="Invite link" action={{ label: "Done", onClick: back }}>
        <span className="hy-lbl">Invite link for {current.name}</span>
        <p className="hy-link" data-hy="link">{link}</p>
        <button type="button" className="hy-btn is-main" onClick={copy}>{copied ? <><Tick />Copied</> : "Copy link"}</button>
        <a className="hy-btn" href={`sms:?&body=${encodeURIComponent(text)}`}>Open in Messages</a>
        <p className="hy-note">Expires {fmtExp(current.expires)} (72 hours). Anyone with the link can start setup for {current.name} only, and they still need the code texted to the number on file. A new link replaces this one.</p>
        <p className="hy-err" role="status">{err}</p>
      </Frame>
    );
  }

  if (mode === "enroll") return (
    <Frame title="Setup here">
      <EnrollFlow name={current.name} Heading="h2"
        driver={{ verify: (c) => verifyCode(current.id, c), register: (o) => registerPasskey(current.id, o), resend: () => resendCode(current.id) }}
        onDone={() => { changed(); back(); }} onLater={() => { changed(); back(); }} />
    </Frame>
  );

  return (
    <Frame title="View Students" action={close}>
      <span className="hy-lbl">Active students</span>
      {students === null && !err && <p className="hy-note" role="status">Loading…</p>}
      {students && students.length === 0 && <p className="hy-note">No students yet. Tap Add Student to enroll the first one.</p>}
      {(students || []).map((s, i) => (
        <div key={s.id} className="hy-row" data-hy="student" data-name={s.name}>
          <Mark name={s.name} index={i} />
          <div className="hy-row-who">
            <b>{s.name}</b>
            <span>{s.role === "teacher" ? "Teacher · " : ""}{INSTRUMENT_WORD[s.instrument] || s.instrument} · {s.phone} · {s.enrolled ? "passkey set" : "not set up yet"}</span>
          </div>
          <div className="hy-row-acts">
            <button type="button" className="hy-btn is-auto" disabled={busy} aria-label={(linkLive(s) ? "Link for " : "New link for ") + s.name}
              onClick={() => showLink(s)}>{linkLive(s) ? "Link" : "New link"}</button>
            {!s.enrolled && <button type="button" className="hy-btn is-auto" disabled={busy} aria-label={"Setup here for " + s.name}
              onClick={() => startHere(s)}>Setup here</button>}
            {s.role === "teacher" ? null : confirmId === s.id
              ? <button type="button" className="hy-btn is-auto is-danger" disabled={busy} aria-label={"Confirm: remove " + s.name}
                  onClick={() => run(async () => { await removeStudent(s.id); setConfirmId(null); changed(); })}>Confirm</button>
              : <button type="button" className="hy-btn is-auto" aria-label={"Remove " + s.name} onClick={() => setConfirmId(s.id)}>Remove</button>}
          </div>
        </div>
      ))}
      <p className="hy-err" role="status">{err}</p>
      <p className="hy-note">Removing a student hides them from the sign-in list. Their practice history stays on the iPad and returns if the same name is added again.</p>
      <button type="button" className="hy-btn is-main" onClick={() => { setForm(EMPTY); setErr(""); setMode("form"); }}>Add Student</button>
      {footer}
    </Frame>
  );
}
