import { useState } from "react";
import "./circle.css";
import "./sheet.css";

/* The calm dark sheet for dense tools (Songbook, Tuner, the studios, diagrams
   that need room). It covers the screen over the softly blurred, darkened room.

   Props
   - title: shown top left
   - onBack(): leave to the menu
   - seatedSrc: address of the seated picture (the blurred room is made from it)
   - name: short word added as a class, "hs-<name>", so one tool can be styled
   - wide: let the content use the full width
   - children: content, or a function (leave) => content. "leave" unmounts the
     content at once (so a microphone or a sound stops that moment) and then
     goes back to the menu. */
export default function Sheet({ title, lang, onBack, seatedSrc, name = "", wide, children }) {
  const [open, setOpen] = useState(true);
  const leave = () => { setOpen(false); onBack(); };
  return (
    <div className={"hs-root" + (name ? " hs-" + name : "") + (wide ? " is-wide" : "")}>
      <img className="hs-room" src={seatedSrc} alt="" aria-hidden="true" draggable={false} />
      <div className="hs-shade" />
      <div className="hs-body">
        <header className="hs-head">
          <h1 className="hs-title" lang={lang}>{title}</h1>
          <button type="button" className="cg-plain hs-back" onClick={leave}>Back to menu</button>
        </header>
        <main className="hs-main">
          {open ? (typeof children === "function" ? children(leave) : children) : null}
        </main>
      </div>
    </div>
  );
}

// Shown while a tool's code is still loading.
export function SheetLoading({ title, onBack, seatedSrc }) {
  return (
    <Sheet title={title} onBack={onBack} seatedSrc={seatedSrc}>
      <p className="hx-quiet" role="status">Loading</p>
    </Sheet>
  );
}
