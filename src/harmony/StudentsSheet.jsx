import { useMemo } from "react";
import StudentsAdmin from "../auth/StudentsAdmin.jsx";
import "../immersive/circle.css";
import "../immersive/sheet.css";
import "./harmony.css";

/* View Students and Add Student, in the dark sheet over the softened room.
   Every action is today's (src/auth/StudentsAdmin.jsx): new link, copy link,
   open in Messages, setup here, remove with confirm, and the expired teacher
   sign in message. The "This device" note and its Sign out button are the
   ones from today's Students screen. */
export default function StudentsSheet({ onBack, seatedSrc, onRosterChange, onSignOut }) {
  // Made once, so typing in a field never loses its place when the app redraws.
  const Frame = useMemo(() => ({ title, action, children }) => (
    <div className="hs-root hs-students">
      <img className="hs-room" src={seatedSrc} alt="" aria-hidden="true" draggable={false} />
      <div className="hs-shade" />
      <div className="hs-body">
        <header className="hs-head">
          <h1 className="hs-title">{title}</h1>
          {action && <button type="button" className="cg-plain hs-back hy-head-btn" onClick={action.onClick}>{action.label}</button>}
        </header>
        <main className="hs-main"><div className="hy-wrap">{children}</div></main>
      </div>
    </div>
  ), [seatedSrc]);
  const footer = (
    <div className="hy-sect">
      <span className="hy-lbl">This device</span>
      <p className="hy-note" style={{ marginTop: 0 }}>
        This iPad stays signed in as Teacher so the songbook is one tap away. Sign out to hand it to someone else. It returns to the sign in screen and the next person picks their own name.
      </p>
      <button type="button" className="hy-btn" onClick={onSignOut}>Sign out</button>
    </div>
  );
  return <StudentsAdmin Frame={Frame} onClose={onBack} onRosterChange={onRosterChange} footer={footer} />;
}
