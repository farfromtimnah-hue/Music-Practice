import { useEffect, useRef } from "react";
import Stage, { Mark } from "./Stage.jsx";
import { TEACHER_ID } from "./flow.js";

/* Sign in. Two steps, as today: choose a name, then Sign in with Face ID /
   Touch ID. The teacher signs in with Face ID / Touch ID from the first step.
   Every message, loading state and error state is today's (src/App.jsx,
   screens nameSelect and pin); only the long dashes are gone.

   Props
   - roster: [{ id, name, instrument, enrolled }] or null while it loads
   - rosterErr: why the list did not load, or ""
   - onRetryRoster()
   - chosen: the name picked in step one (TEACHER_ID for the teacher), or "" for step one
   - onChoose(name), onBack()
   - busy: a sign in is being checked
   - message: the last sign in error, or ""
   - onStudentSignIn(), onTeacherSignIn() */
export default function Entry({ roster, rosterErr, onRetryRoster, chosen, onChoose, onBack, busy, message, onStudentSignIn, onTeacherSignIn }) {
  const main = useRef(null);
  useEffect(() => { if (chosen && main.current) main.current.focus({ preventScroll: true }); }, [chosen]);

  if (chosen) {
    const teacher = chosen === TEACHER_ID;
    const list = roster || [];
    const index = list.findIndex((x) => x.name === chosen);
    const st = index >= 0 ? list[index] : null;
    const notSetUp = !teacher && st && !st.enrolled;
    const status = message || (teacher ? "" : (!st && !rosterErr ? "Loading…" : rosterErr));
    return (
      <Stage label="Sign in">
        <div className="hy-person">
          <Mark name={teacher ? "Teacher" : chosen} index={teacher ? 0 : Math.max(index, 0)} />
          <h1 className="hy-h1" data-hy="chosen">{teacher ? "Teacher" : chosen}</h1>
        </div>
        {notSetUp ? (
          <p className="hy-err" role="alert">{chosen} isn't set up on this iPad yet. Ask your teacher.</p>
        ) : (
          <button type="button" className="hy-btn is-main" ref={main} disabled={busy || (!teacher && !st)}
            onClick={teacher ? onTeacherSignIn : onStudentSignIn}>
            {busy ? "Checking…" : "Sign in with Face ID / Touch ID"}
          </button>
        )}
        <p className="hy-err" role="status" data-hy="status">{status}</p>
        <button type="button" className="hy-btn is-quiet" onClick={onBack}>Back</button>
      </Stage>
    );
  }

  return (
    <Stage label="Sign in">
      <h1 className="hy-h1">Who is practicing?</h1>
      <p className="hy-sub">Choose your name to sign in.</p>
      <div className="hy-names" data-hy="names">
        {(roster || []).map((st, i) => (
          <button key={st.id} type="button" className="hy-who" onClick={() => onChoose(st.name)}>
            <Mark name={st.name} index={i} /><span>{st.name}</span>
          </button>
        ))}
        {!roster && !rosterErr && <p className="hy-status" role="status">Loading…</p>}
        {rosterErr && (
          <div role="alert">
            <p className="hy-err">{rosterErr}</p>
            <button type="button" className="hy-btn" onClick={onRetryRoster}>Try again</button>
          </div>
        )}
      </div>
      <div className="hy-foot">
        <button type="button" className="hy-btn is-quiet" disabled={busy} onClick={onTeacherSignIn}>
          {busy ? "Checking…" : "Teacher: Face ID / Touch ID"}
        </button>
        <p className="hy-err" role="status" data-hy="status">{message}</p>
      </div>
    </Stage>
  );
}
