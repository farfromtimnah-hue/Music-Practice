import { useLayoutEffect, useRef } from "react";
import { fitToVisibleViewport } from "../immersive/visibleViewport.js";
import "../immersive/opening.css"; // the Lexend font files
import "./harmony.css";

const BASE = import.meta.env.BASE_URL;
export const OUTSIDE_SRC = BASE + "immersive/outside.jpg";
export const ICON_SRC = BASE + "apple-touch-icon.png?v=2";

// Soft colours for the square with a person's first letter. No yellow or gold.
const MARK_COLORS = ["#5cc8ff", "#ff8a70", "#b9a6ff", "#7fdcc0", "#f4a6c8", "#a8d8a0"];
export const markColor = (i) => MARK_COLORS[((i % MARK_COLORS.length) + MARK_COLORS.length) % MARK_COLORS.length];
export const initialOf = (name) => (String(name || "").trim()[0] || "?").toUpperCase();

export function Mark({ name, index = 0 }) {
  return <span className="hy-mark" style={{ background: markColor(index) }} aria-hidden="true">{initialOf(name)}</span>;
}

export const Tick = () => (
  <svg className="hy-tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor"
    strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>
);

/* The house outside at dusk, with one glass panel. Sign in, parent setup and
   learning style all stand on it.
   tall: a panel with more words in it (it may scroll, and the picture is shorter on a phone held upright)
   wide: a panel that may grow wider on a short sideways screen */
export default function Stage({ tall = false, wide = false, label, children }) {
  const root = useRef(null);
  useLayoutEffect(() => fitToVisibleViewport(root.current), []);
  return (
    <main className={"hy-root" + (tall ? " is-tall" : "")} ref={root}>
      <img className="hy-view" src={OUTSIDE_SRC} alt="The glass house over the sea at dusk" draggable={false} />
      <div className="hy-dusk" />
      <section className={"hy-panel" + (tall ? " is-tall" : "") + (wide ? " is-wide" : "")} aria-label={label}>
        <div className="hy-brand"><img src={ICON_SRC} alt="" /><b>Harmony and Theory</b></div>
        {children}
      </section>
    </main>
  );
}
