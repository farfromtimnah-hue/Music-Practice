import { FILL_ORDER, GEO, keyPosition, spiralPoints } from "./circleOrder.js";
import { panelShape } from "./glass.js";
import Glass from "./Glass.jsx";
import { Accidental, Note } from "./Signs.jsx";
import { show, spoken } from "./quizRules.js";
import "./circle.css";
import "./quiz.css";

/* Shared pieces for the question games (Start Practice, Notas em Português).
   Same family as Fill in the Circle: the same glass, the same dark pills, the
   same blue, the same quiet corner button. Sizes are in 1600 by 900 units and
   the stage scales with the rectangle where the whole seated picture shows. */

const KEYS_CLEAR = 668; // the keys begin just below this line in the seated picture

const PANELS = {
  full: { x: 390, y: 22, w: 820, h: 628, r: 44 },
  small: { x: 390, y: 74, w: 820, h: 470, r: 44 },
};
const REGION = { x: 340, y: 0, w: 920, h: 680 };
const LIT = [390, 0, 1210, 660];
const VEIL = "rgba(11,10,13,0.34)"; // sentences need a calmer ground than single letters
const DRAW = { full: panelShape(PANELS.full), small: panelShape(PANELS.small) };

/* ---------- marks drawn in code ---------- */

const ICONS = {
  check: <path d="M4 12.5l5 5L20 6.5" />,
  cross: <path d="M6 6l12 12M18 6L6 18" />,
  down: <path d="M12 4v15M5.5 12.5L12 19l6.5-6.5" />,
  right: <path d="M4 12h15M12.5 5.5L19 12l-6.5 6.5" />,
  left: <path d="M20 12H5M11.5 5.5L5 12l6.5 6.5" />,
};

export function Icon({ name, className = "" }) {
  return (
    <svg className={"qz-icon " + className} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}

/* ---------- text with note names, signs and arrows drawn in code ---------- */

const TOKEN = /(♯|♭|→|\b[A-G][#b](?![A-Za-z#]))/;

export function Rich({ text, size }) {
  return String(text).split(TOKEN).map((part, i) => {
    if (part === "♯") return <span key={i} className="cg-note"><Accidental kind="#" h={size * 0.74} /></span>;
    if (part === "♭") return <span key={i} className="cg-note"><Accidental kind="b" h={size * 0.68} /></span>;
    if (part === "→") return <Icon key={i} name="right" className="qz-inline" />;
    if (/^[A-G][#b]$/.test(part)) return <Note key={i} name={part} size={size} />;
    return part;
  });
}

// One of today's strings, shown the preview way: mark, words, arrow.
export function Shown({ raw, size, className = "" }) {
  const s = show(raw);
  return (
    <span className={"qz-shown " + className} aria-label={spoken(raw)}>
      {s.icon && <Icon name={s.icon} />}
      {s.arrow === "left" && <Icon name="left" />}
      <span aria-hidden="true"><Rich text={s.text} size={size} /></span>
      {s.arrow === "right" && <Icon name="right" />}
    </span>
  );
}

/* ---------- stage, panel, buttons ---------- */

// exit: optional { label, onClick }, a second quiet corner button (top left)
// for stepping out of one game to that activity's own menu.
export function QuizStage({ rect, onBack, exit, children }) {
  const scale = rect.w / GEO.w;
  if (rect.vw < rect.vh) {
    const top = rect.y + Math.max(6, 0.03 * rect.h);
    return (
      <div className="cg-root">
        <div className="cg-turn" style={{ left: rect.x + 10, width: rect.w - 20, top, height: rect.y + 0.43 * rect.h - top }}>
          <div className="cg-turn-card" role="status">
            <p>Turn your screen sideways to play</p>
            <button type="button" className="cg-plain" onClick={onBack}>Back to menu</button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="cg-root qz-root">
      <div className="cg-stage" style={{ left: rect.x, top: rect.y, transform: `scale(${scale})`, "--s": scale }}>
        {children}
      </div>
      {exit && (
        <button type="button" className="cg-plain cg-exit" onClick={exit.onClick}>
          <Icon name="left" />{exit.label}
        </button>
      )}
      <button type="button" className="cg-plain cg-back" onClick={onBack}>Back to menu</button>
    </div>
  );
}

export function Panel({ size = "full", src, scale, children, label }) {
  const p = PANELS[size];
  return (
    <>
      <div className="cg-glass-box" style={{ left: REGION.x, top: REGION.y, width: REGION.w, height: REGION.h }}>
        <Glass key={size} src={src} scale={scale} region={REGION} draw={DRAW[size]} lit={LIT} keysClear={KEYS_CLEAR}
          veil={VEIL} className="cg-glass qz-glass" />
      </div>
      <section className={"qz-panel qz-panel-" + size} aria-label={label}
        style={{ left: p.x, top: p.y, width: p.w, height: p.h }}>
        {children}
      </section>
    </>
  );
}

const ROWS = { 4: [44, 186, 328, 470], 3: [115, 257, 399], 2: [186, 328], 1: [257] };
const WIDTH = { note: 200, chord: 300, long: 340, mode: 340 };

// Where each answer goes: split on both sides of the panel, first half on the left.
export function pillPlaces(count) {
  const left = Math.ceil(count / 2);
  const right = count - left;
  return Array.from({ length: count }, (_, i) =>
    i < left ? { side: "left", y: ROWS[left][i] } : { side: "right", y: ROWS[right][i - left] });
}

// Long answers get wider pills instead of smaller, hard to read text.
export function pillVariant(options) {
  const longest = Math.max(...options.map((o) => show(o).text.length));
  return longest > 9 ? "long" : longest > 3 ? "chord" : "note";
}

// state: "", "selected", "right", "wrong", "order", "missed", "dim", "off"
// badge: a number, or "check" / "cross"
export function Pill({ raw, sub, place, variant = "note", state = "", badge, onClick, disabled, pressed }) {
  const w = WIDTH[variant];
  const size = variant === "note" ? 52 : variant === "chord" ? 44 : variant === "mode" ? 28 : 30;
  const said = spoken(raw) + (sub ? ". " + spoken(sub) : "") +
    (state === "right" ? ", correct" : state === "wrong" ? ", not correct" : state === "missed" ? ", this was part of the answer" :
      state === "order" ? ", right note, wrong place" : "") + (typeof badge === "number" ? ", number " + badge : "");
  return (
    <button
      type="button"
      className={"cg-tile qz-pill qz-pill-" + variant + (state ? " is-" + state : "")}
      style={{ left: place.side === "left" ? 350 - w : 1250, width: w, "--y": place.y + "px" }}
      aria-label={said}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="qz-pill-text" aria-hidden="true">
        <span><Rich text={show(raw).text} size={size} /></span>
        {sub && <span className="qz-pill-sub"><Rich text={show(sub).text} size={22} /></span>}
      </span>
      {badge != null && (
        <span className="qz-badge" aria-hidden="true">
          {typeof badge === "number" ? badge : <Icon name={badge} />}
        </span>
      )}
    </button>
  );
}

export function PanelButton({ raw, onClick, quiet, autoFocus }) {
  return (
    <button type="button" className={"qz-btn" + (quiet ? " is-quiet" : "")} onClick={onClick} autoFocus={autoFocus}>
      <Shown raw={raw} size={30} />
    </button>
  );
}

// Quiet progress dots. Filled is right, hollow is wrong (shape, not only color).
export function Dots({ total, at, results }) {
  return (
    <div className="qz-dots" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => {
        const cls = results && i < results.length ? (results[i] ? " is-ok" : " is-no") : i === at ? " is-cur" : results ? "" : i < at ? " is-done" : "";
        return <span key={i} className={"qz-dot" + cls} />;
      })}
    </div>
  );
}

/* ---------- the small glass circle with one key lit ---------- */

const MINI_BOX = { x: 470, y: -2, size: 660 };
const MINI_PATH = "M " + spiralPoints(160).map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join(" L ");

// activeKey: the key that is lit. Optional extras for the circle games:
// filled (keys whose names show; the rest are dots), target (the place being
// filled, which carries the bead), token (a small ring on the key the round
// came from) and marks (slot numbers for places that are still empty).
export function MiniCircle({ activeKey, size = 244, filled, target, token, marks, label }) {
  const k = size / MINI_BOX.size;
  const said = label || (activeKey ? "The circle, with " + spoken(activeKey) + " lit" : "The circle");
  return (
    <div className="qz-mini" style={{ width: size, height: size }} role="img" aria-label={said}>
      <div className="qz-mini-in" style={{ transform: `scale(${k})` }}>
        <svg width={MINI_BOX.size} height={MINI_BOX.size} viewBox={`${MINI_BOX.x} ${MINI_BOX.y} ${MINI_BOX.size} ${MINI_BOX.size}`} aria-hidden="true">
          <defs>
            <mask id="qz-mini-rim" maskUnits="userSpaceOnUse" x="0" y="-10" width="1600" height="900">
              <path d={MINI_PATH} fill="none" stroke="#fff" strokeWidth={GEO.band + 3} strokeLinecap="round" strokeLinejoin="round" />
              <path d={MINI_PATH} fill="none" stroke="#000" strokeWidth={GEO.band - 3} strokeLinecap="round" strokeLinejoin="round" />
            </mask>
          </defs>
          <path d={MINI_PATH} fill="none" stroke="rgba(11,10,13,0.46)" strokeWidth={GEO.band} strokeLinecap="round" strokeLinejoin="round" />
          <rect x="0" y="-10" width="1600" height="900" fill="rgba(255,255,255,0.62)" mask="url(#qz-mini-rim)" />
        </svg>
        {FILL_ORDER.map((key) => {
          const p = keyPosition(key);
          const lit = key === activeKey;
          const style = { left: p.x - MINI_BOX.x - 55, top: p.y - MINI_BOX.y - 55, fontSize: p.size + 14 };
          if (key === target) return <div key={key} className="qz-mini-key is-target" style={style} />;
          if (filled && !filled.includes(key)) {
            return (
              <div key={key} className={"qz-mini-key" + (marks && marks[key] ? " is-mark" : " is-empty")} style={style}>
                {marks && marks[key] ? <span>{marks[key]}</span> : null}
              </div>
            );
          }
          return (
            <div key={key} className={"qz-mini-key" + (lit ? " is-lit" : "") + (key === token ? " is-token" : "")} style={style}>
              <Note name={key} size={p.size + 14} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- all seven chords of the key, some marked ---------- */

export function ChordGrid({ chords, marked, qualityWord }) {
  return (
    <div className="qz-chords">
      {chords.map((c) => (
        <div key={c.num} className={"qz-chord" + (marked.includes(c.num) ? " is-marked" : "") + " is-" + c.quality}>
          <span className="qz-chord-num">{c.num}</span>
          <span className="qz-chord-name"><Rich text={c.name} size={34} /></span>
          <span className="qz-chord-q">{qualityWord(c.quality)}</span>
        </div>
      ))}
    </div>
  );
}
