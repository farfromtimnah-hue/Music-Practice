import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GEO } from "./circleOrder.js";
import {
  SHARP_ORDER, FLAT_ORDER, SHARP_KEYS, FLAT_KEYS, CIRCLE_ORDER, LETTERS, FINGER_NAMES, PATH_SHARP, PATH_FLAT,
  SCALE_ORDER_KEYS, prevKey, pretty, sideOf, readStickers, earnSticker, scaleByName, scaleMidis,
  scaleFreqs,
} from "../circlefill/circleData.js";
import { ensureCtx, playScale, playTone, stopScale } from "../circlefill/circleAudio.js";
import Sticker from "../circlefill/Sticker.jsx";
import { Keyboard } from "../keyboard/KeyboardStudio.jsx";
import { arraysEqual } from "./quizData.js";
import { NEW, multiPillState } from "./quizRules.js";
import { Accidental } from "./Signs.jsx";
import { Icon, MiniCircle, Panel, PanelButton, Pill, QuizStage, Rich, pillPlaces } from "./QuizKit.jsx";
import RingCircle from "./RingCircle.jsx";
import RewardScene, { useReward } from "./RewardScene.jsx";
import { handButtons, handFingers } from "./handNotes.js";
import "./games.css";

/* Circle Games, in the preview's look. The games, their steps, their wording
   and their scoring are today's (src/circlefill/CircleGames.jsx, CircleFill.jsx
   in hand mode, Hand.jsx and Family.jsx). The rules and data are imported from
   src/circlefill; only the screens are drawn here, because every circle must
   be the overlapping glass circle and the old screens cannot be restyled into
   it from outside.

   Deliberate changes, all asked for:
   - every circle is the overlapping glass circle
   - the hand uses sharps and flats, spelled for the key counted from
   - the "which notes" question offers only sharps, or only flats
   - on "Which notes are sharp (or flat) in ...", the order counts, shown and
     checked the same way as in Start Practice

   Logging and stickers: the hub is given onLog and studentName. The real app
   passes today's logger and the signed in name, so the log lines and the
   sticker book are today's. The preview page passes a logger that does
   nothing, and its storage is kept apart by previewGuard.js. */
const said = (n) => n[0] + (n[1] === "#" ? " sharp" : n[1] === "b" ? " flat" : "");

/* ---------- small shared pieces ---------- */

function Head({ kicker, title, done, total }) {
  return (
    <header className="qz-head is-plain gm-head">
      <div className="qz-head-left">
        {kicker && <span className="gm-kicker">{kicker}</span>}
        <span className="gm-head-title">{title}</span>
      </div>
      <div className="qz-head-right">
        <span className="qz-count" data-qz="count">{done}{NEW.ofWord}{total}</span>
      </div>
    </header>
  );
}

// A note button at a free position (the two column grids beside the panel).
function Tile({ x, y, w = 200, cls = "", state = "", badge, label, children, ...rest }) {
  return (
    <button type="button" className={"cg-tile qz-pill " + cls + (state ? " is-" + state : "")}
      style={{ left: x, width: w, "--y": y + "px" }} aria-label={label} {...rest}>
      <span className="qz-pill-text" aria-hidden="true"><span>{children}</span></span>
      {badge != null && (
        <span className="qz-badge" aria-hidden="true">{typeof badge === "number" ? badge : <Icon name={badge} />}</span>
      )}
    </button>
  );
}

const Feedback = ({ right, children }) => (
  <div className={"qz-feedback " + (right ? "is-right" : "is-wrong")} role="status" data-qz="feedback">
    <span className="qz-shown"><Icon name={right ? "check" : "cross"} /><span>{children}</span></span>
  </div>
);

/* ---------- the hand (logic copied unchanged from src/circlefill/Hand.jsx) ---------- */

// Geometry (viewBox 340 x 290). Index 0 is the thumb.
const FINGERS = [
  { x1: 88, y1: 235, x2: 38, y2: 168 },
  { x1: 115, y1: 190, x2: 115, y2: 58 },
  { x1: 175, y1: 190, x2: 175, y2: 38 },
  { x1: 235, y1: 190, x2: 235, y2: 55 },
  { x1: 295, y1: 190, x2: 295, y2: 95 },
];
const W = 54;

function useHand({ mode, startKey, onSolved }) {
  const letters = handFingers(startKey, mode);
  const n = letters.length;
  const offset = mode === "sharp" ? 0 : 1; // flat mode skips the thumb
  const [placed, setPlaced] = useState([startKey]);
  const [tries, setTries] = useState(0);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(-1);
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);

  const nextIdx = placed.length;
  const solved = placed.length >= n;
  const glow = !solved && tries >= 2 ? letters[nextIdx] : null;

  // A letter always goes to the glowing finger: there is only ever one.
  const place = (letter) => {
    if (solved) return;
    if (letter === letters[nextIdx]) {
      const np = [...placed, letter];
      setPlaced(np); setTries(0); setMsg("");
      if (np.length >= n) onSolved && onSolved(letter);
    } else {
      setTries((t) => t + 1); setMsg("Try again");
      setBad(nextIdx); setTimeout(() => setBad(-1), 320);
    }
  };
  const down = (e, letter) => {
    if (solved || e.button > 0) return;
    e.currentTarget.setPointerCapture && e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { letter, sx: e.clientX, sy: e.clientY, moved: false };
    setDrag(null);
  };
  const move = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 24) d.moved = true;
    if (d.moved) setDrag({ letter: d.letter, x: e.clientX, y: e.clientY });
  };
  // A tap places the letter. A drag places it when let go anywhere on the
  // panel with the hand (no aiming at the finger) or back on its own button.
  // Let go anywhere else, it is simply put back.
  const up = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;
    if (!d.moved) { place(d.letter); return; }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el.closest && (el.closest(".qz-panel") || el.closest(".gm-letter") === e.currentTarget)) place(d.letter);
    else setMsg("");
  };
  const cancel = () => { dragRef.current = null; setDrag(null); };
  const tapFinger = () => { if (!solved) setMsg("Tap a letter."); };
  const keySelect = (l) => place(l);

  return { letters, n, offset, placed, msg, bad, drag, nextIdx, solved, glow, down, move, up, cancel, tapFinger, keySelect };
}

function HandDrawing({ h, mode, startKey }) {
  const { n, offset, placed, nextIdx, solved, bad } = h;
  return (
    <svg viewBox="0 0 340 290" className="gm-hand" role="img"
      aria-label={`Hand. Start note ${said(startKey)} is on the ${FINGER_NAMES[offset].toLowerCase()}.`}>
      {FINGERS.map((f, i) => {
        const folded = mode === "flat" && i === 0;
        const g = folded ? { x1: 88, y1: 240, x2: 66, y2: 214 } : f;
        return <line key={"o" + i} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} className="gm-hand-edge" strokeWidth={W + 4} strokeLinecap="round" opacity={folded ? 0.4 : 1} />;
      })}
      <rect x="86" y="168" width="238" height="116" rx="40" className="gm-hand-edge-fill" />
      {FINGERS.map((f, i) => {
        const folded = mode === "flat" && i === 0;
        const g = folded ? { x1: 88, y1: 240, x2: 66, y2: 214 } : f;
        return <line key={"f" + i} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} className="gm-hand-skin" strokeWidth={W} strokeLinecap="round" opacity={folded ? 0.4 : 1} />;
      })}
      <rect x="88" y="170" width="234" height="112" rx="38" className="gm-hand-skin-fill" />
      {FINGERS.map((f, i) => {
        if (i === 0) return null;
        const y = (f.y2 + 30 + 200) / 2;
        return (
          <text key={"n" + i} x={f.x1} y={y} textAnchor="middle" dominantBaseline="central" transform={`rotate(-90 ${f.x1} ${y})`}
            className="gm-hand-word">{FINGER_NAMES[i]}</text>
        );
      })}
      {mode === "flat" && <text x="62" y="272" textAnchor="middle" className="gm-hand-word">Thumb in</text>}

      {FINGERS.map((f, i) => {
        if (mode === "flat" && i === 0) return null;
        const li = i - offset;
        const isPlaced = li < placed.length;
        const isNext = li === nextIdx && !solved;
        const isPinky = li === n - 1;
        const cls = "gm-finger" + (isNext ? " is-next" : "") + (isPlaced ? " is-placed" : "") +
          (solved && isPinky ? " is-answer" : "") + (bad === li ? " is-bad" : "");
        return (
          <g key={"t" + i} data-finger={i} onClick={() => h.tapFinger(li)} className={cls}>
            <line x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} stroke="transparent" strokeWidth={W} strokeLinecap="round" />
            <circle cx={f.x2} cy={f.y2} r="25" />
            <text x={f.x2} y={f.y2 + 1} textAnchor="middle" dominantBaseline="central">
              {isPlaced ? pretty(placed[li]) : isNext ? "?" : ""}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// The seven notes, four on one side and three on the other, like every answer
// in the question games. Tap one to put it on the glowing finger, or drag it
// anywhere onto the hand.
function LetterTiles({ h, startKey }) {
  const places = pillPlaces(LETTERS.length);
  return handButtons(startKey).map((l, i) => (
    <Tile key={l} x={places[i].side === "left" ? 150 : 1250} y={places[i].y}
      cls={"gm-letter" + (h.glow === l ? " is-hint" : "")}
      label={said(l)}
      onPointerDown={(e) => h.down(e, l)} onPointerMove={h.move} onPointerUp={h.up} onPointerCancel={h.cancel}
      onLostPointerCapture={h.cancel}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); h.keySelect(l); } }}
    ><Rich text={l} size={46} /></Tile>
  ));
}

function HandBoard({ start, side, mini, onSolved, onKnow }) {
  const h = useHand({ mode: side, startKey: start, onSolved });
  return (
    <>
      <div className="gm-hand-row">
        <HandDrawing h={h} mode={side} startKey={start} />
        <div className="gm-side">
          {mini}
          <div className={"gm-msg" + (h.msg === "Try again" ? " is-bad" : "")} aria-live="polite">{h.msg}</div>
          <PanelButton raw="I know it" quiet onClick={onKnow} />
        </div>
      </div>
      <Portal><LetterTiles h={h} startKey={start} /></Portal>
      {h.drag && createPortal(
        <div className="gm-ghost" style={{ transform: `translate(${h.drag.x - 30}px, ${h.drag.y - 30}px)` }}>{pretty(h.drag.letter)}</div>,
        document.body
      )}
    </>
  );
}

// Lets content written inside the panel appear beside it, on the stage.
function Portal({ children }) {
  const [host, setHost] = useState(null);
  const probe = useRef(null);
  useEffect(() => { setHost(probe.current ? probe.current.closest(".cg-stage") : null); }, []);
  return (
    <>
      <span ref={probe} hidden />
      {host ? createPortal(children, host) : null}
    </>
  );
}

/* One "find the next key" question: the hand, or "I know it".
   (logic copied unchanged from HandStep in src/circlefill/Hand.jsx) */
function HandStep({ frame, head, mini, prev, target, side, nextLabel, onSolved, onNext }) {
  const start = prev;
  const answer = target;
  const [view, setView] = useState("hand"); // hand | know
  const [done, setDone] = useState(false);
  const [note, setNote] = useState("");
  const scale = frame.rect.w / GEO.w;

  const finish = () => { if (done) return; setDone(true); onSolved && onSolved(answer); };
  const guess = (l) => {
    if (l === answer) { setNote(""); finish(); }
    else { setNote("Try the hand"); setView("hand"); }
  };
  const places = pillPlaces(LETTERS.length);

  return (
    <QuizStage rect={frame.rect} onBack={frame.onBack} exit={frame.exit}>
      <Panel size="full" src={frame.seatedSrc} scale={scale} label={head.title}>
        <Head {...head} />
        {done ? (
          <div className="gm-answer" data-qz="hand-done">
            <div className="gm-answer-big" aria-live="polite"><Rich text={answer} size={120} /></div>
            <div className="gm-answer-line">The key is <strong><Rich text={target} size={40} /></strong></div>
            <PanelButton raw={nextLabel} onClick={onNext} autoFocus />
          </div>
        ) : (
          <div className="qz-body gm-step" data-qz="hand">
            <p className="gm-ask">
              Put <strong><Rich text={start} size={36} /></strong> on your {side === "sharp" ? "thumb" : "pointer"}. What letter lands on the pinky?
            </p>
            {note && <div className="gm-callout" role="status">{note}</div>}
            {view === "hand" ? (
              <HandBoard key={start + side} start={start} side={side} mini={mini}
                onSolved={() => { setNote(""); finish(); }} onKnow={() => { setNote(""); setView("know"); }} />
            ) : (
              <div className="gm-hand-row is-know">
                {mini}
                <div className="gm-side">
                  <p className="gm-ask">Tap the pinky letter.</p>
                  <PanelButton raw="Use the hand" quiet onClick={() => setView("hand")} />
                </div>
              </div>
            )}
          </div>
        )}
      </Panel>
      {!done && view === "know" && handButtons(start).map((l, i) => (
        <Pill key={l} raw={l} place={places[i]} variant="note" onClick={() => guess(l)} />
      ))}
    </QuizStage>
  );
}

/* ---------- the family of a key (from src/circlefill/Family.jsx) ---------- */

const KeyboardIcon = () => (
  <svg className="qz-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="5" width="20" height="14" rx="2" /><path d="M8 5v8M12 5v14M16 5v8" />
  </svg>
);
const SpeakerIcon = () => (
  <svg className="qz-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7" />
  </svg>
);

function FamilyReveal({ frame, head, keyName, nextLabel, onNext }) {
  const STICKER_OWNER = frame.owner;
  const scaleInfo = scaleByName(keyName);
  const [isNew, setIsNew] = useState(false);
  const [showKb, setShowKb] = useState(false);
  const [playIdx, setPlayIdx] = useState(-1);
  const scale = frame.rect.w / GEO.w;
  const [scene, playScene, endScene] = useReward();
  useEffect(() => { playScene(); }, [keyName, playScene]);

  // Earn the sticker the first time this screen appears for this key.
  useEffect(() => {
    setIsNew(earnSticker(STICKER_OWNER, keyName));
    return () => stopScale();
  }, [keyName]);

  const midis = useMemo(() => scaleMidis(keyName), [keyName]);
  const lit = useMemo(() => {
    const map = new Map();
    const upto = playIdx >= 0 ? playIdx : midis.length - 1;
    midis.forEach((m, i) => { if (i <= upto) map.set(m, { label: scaleInfo.notes[i], finger: "" }); });
    return map;
  }, [midis, scaleInfo, playIdx]);

  const hear = () => {
    ensureCtx();
    setPlayIdx(-1);
    playScale(scaleFreqs(keyName), (i) => setPlayIdx(i), () => setPlayIdx(-1));
  };

  if (scene) return <RewardScene kind={scene} rect={frame.rect} onDone={endScene} />;

  return (
    <QuizStage rect={frame.rect} onBack={frame.onBack} exit={frame.exit}>
      <Panel size="full" src={frame.seatedSrc} scale={scale} label={"The family of " + said(keyName)}>
        <Head {...head} />
        <div className="qz-body gm-reveal" data-qz="reveal">
          <div className="gm-reveal-top">
            <Sticker k={keyName} size={150} pop={isNew} />
            <div className="gm-reveal-words">
              <h2 className="gm-title">The family of <Rich text={keyName} size={46} /></h2>
              <div className="gm-line" aria-label={scaleInfo.notes.map(said).join(", ")}>
                {scaleInfo.notes.map((n, i) => (
                  <span key={i} className={"gm-note" + (n.length > 1 ? " is-acc" : "") + (playIdx === i ? " is-now" : "")} aria-hidden="true">
                    <Rich text={n} size={40} />
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="qz-row gm-reveal-btns">
            <button type="button" className="qz-btn is-quiet" onClick={() => setShowKb((v) => !v)} aria-pressed={showKb}>
              <KeyboardIcon />{showKb ? "Hide keyboard" : "Show on keyboard"}
            </button>
            <button type="button" className="qz-btn is-quiet" onClick={hear}><SpeakerIcon />Hear it</button>
          </div>
          {showKb && <div className="gm-kb"><Keyboard lit={lit} accent="#acd6ef" /></div>}
        </div>
      </Panel>
      <Pill raw={nextLabel} place={{ side: "right", y: 257 }} variant="long" state="selected"
        onClick={() => { stopScale(); onNext(); }} />
    </QuizStage>
  );
}

/* ---------- fill the circle with your hand (from CircleFill.jsx, hand mode) ---------- */

export const sharpCount = (k) => (k === "C" ? 0 : SHARP_KEYS.indexOf(k));
const flatCount = (k) => FLAT_KEYS.indexOf(k) + 1;
export const countFor = (k, side) => (side === "sharp" ? sharpCount(k) : flatCount(k));
// In the order the sharps or flats are added: this is the order that is checked.
export const notesFor = (k, side) =>
  side === "sharp"
    ? SHARP_ORDER.slice(0, sharpCount(k)).map((n) => n + "#")
    : FLAT_ORDER.slice(0, flatCount(k)).map((n) => n + "b");

// "2 sharps" as it sits under a key on the results circle: the number and the sign.
const countMark = (n, side) => (n === 0 || side === "neither" ? "0" : (
  <span className="cg-note">{n}<Accidental kind={side === "sharp" ? "#" : "b"} h={22} /></span>
));

const HAND_STAGES = [
  { id: "hand-sharp", kind: "hand", side: "sharp", keys: SHARP_KEYS.slice(1), title: "Sharp side: use your hand" },
  { id: "info-sharp", kind: "info", side: "sharp", keys: SHARP_KEYS, title: "Sharp side: how many, and which" },
  { id: "hand-flat", kind: "hand", side: "flat", keys: FLAT_KEYS, title: "Flat side: use your hand" },
  { id: "info-flat", kind: "info", side: "flat", keys: FLAT_KEYS, title: "Flat side: how many, and which" },
];

function HandFill({ frame }) {
  const stages = HAND_STAGES;
  const [stage, setStage] = useState(0); // 0..3, 4 = results
  const [filled, setFilled] = useState({ C: true });
  const [counts, setCounts] = useState({});
  const [countOk, setCountOk] = useState({});
  const [notesOk, setNotesOk] = useState({});
  const [nameOk, setNameOk] = useState({ C: true });
  const [infoIdx, setInfoIdx] = useState(0);
  const [handIdx, setHandIdx] = useState(0);
  const [phase, setPhase] = useState("count"); // count, notes, reveal
  const [countPick, setCountPick] = useState(null);
  const [sel, setSel] = useState([]);
  const [checked, setChecked] = useState(false);
  const scale = frame.rect.w / GEO.w;
  const [scene, playScene, endScene] = useReward();

  const st = stages[stage];
  const resetInfo = () => { setInfoIdx(0); setPhase("count"); setCountPick(null); setSel([]); setChecked(false); };
  const log = frame.onLog;
  // Today's log lines for the hand game (src/circlefill/CircleFill.jsx, hand mode).
  useEffect(() => { if (log) log({ type: "hand_fill_start" }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const restart = () => {
    setStage(0); setFilled({ C: true }); setCounts({}); setNameOk({ C: true }); setCountOk({}); setNotesOk({});
    setHandIdx(0); resetInfo();
    if (log) log({ type: "hand_fill_start" });
  };
  const nextStage = () => {
    resetInfo(); setHandIdx(0); setStage(stage + 1);
    if (stage + 1 >= stages.length && log) log({ type: "hand_fill_complete", correct: score.total, total: score.max });
    if (st.kind === "hand") playScene(); // the other parts just played sticker films
  };

  const score = useMemo(() => {
    const all = [...SHARP_KEYS, ...FLAT_KEYS];
    const c = (m) => all.filter((k) => m[k]).length;
    const names = c(nameOk), cnt = c(countOk), notes = c(notesOk);
    return { names, cnt, notes, total: names + cnt + notes, max: all.length * 3 };
  }, [nameOk, countOk, notesOk]);

  if (scene) return <RewardScene kind={scene} rect={frame.rect} onDone={endScene} />;

  /* results */
  if (stage >= stages.length) {
    const pct = Math.round((score.total / score.max) * 100);
    const msg = pct === 100 ? "Perfect. You filled in the whole circle from memory." : pct >= 80 ? "Really strong. Try again to make it perfect." : pct >= 60 ? "Good work. Do it again and watch it improve." : "Keep going. Every pass builds the memory.";
    return (
      <QuizStage rect={frame.rect} onBack={frame.onBack}>
        <RingCircle src={frame.seatedSrc} scale={scale}
          look={(k) => (filled[k] ? { count: counts[k] == null ? null : countMark(counts[k], sideOf(k)) } : { show: "dot" })}>
          <div className="rc-center" data-qz="results">
            <div className="rc-sub">Fill in the circle</div>
            <div className="rc-big gm-pct">{pct}%</div>
          </div>
        </RingCircle>
        <div className="rc-note gm-result-note" style={{ left: 30, top: 96 }}>
          <span className="gm-result-line">Keys found: {score.names} of 15</span>
          <span className="gm-result-line">Counts right: {score.cnt} of 15</span>
          <span className="gm-result-line">Notes right: {score.notes} of 15</span>
          <strong className="gm-result-msg">{msg}</strong>
        </div>
        <Pill raw="Try Again" place={{ side: "right", y: 186 }} variant="chord" state="selected" onClick={restart} />
        <Pill raw="Back" place={{ side: "right", y: 328 }} variant="chord" onClick={frame.exit.onClick} />
      </QuizStage>
    );
  }

  const filledKeys = CIRCLE_ORDER.filter((k) => filled[k]);
  const handKey = st.kind === "hand" ? st.keys[handIdx] : null;
  const infoKey = st.kind === "info" ? st.keys[infoIdx] : null;
  const doneCount = st.kind === "hand" ? st.keys.filter((k) => filled[k]).length : infoIdx + (phase === "reveal" ? 1 : 0);
  const head = { kicker: `Part ${stage + 1} of 4`, title: st.title, done: doneCount, total: st.keys.length };

  /* the hand */
  if (st.kind === "hand") {
    return (
      <HandStep
        key={handKey}
        frame={frame}
        head={head}
        mini={<MiniCircle size={216} filled={filledKeys} target={filled[handKey] ? null : handKey} label="The circle so far" />}
        prev={prevKey(handKey)}
        target={handKey}
        side={st.side}
        nextLabel={handIdx + 1 >= st.keys.length ? (stage === 0 ? "Next: how many sharps" : "Next: how many flats") : "Next key"}
        onSolved={() => { setFilled((f) => ({ ...f, [handKey]: true })); setNameOk((o) => ({ ...o, [handKey]: true })); }}
        onNext={() => { if (handIdx + 1 >= st.keys.length) nextStage(); else setHandIdx(handIdx + 1); }}
      />
    );
  }

  /* how many, which ones, then the family */
  const answerNotes = notesFor(infoKey, st.side);
  const accWord = st.side === "sharp" ? "sharps" : "flats";
  const lastInfo = infoIdx + 1 >= st.keys.length;
  const nextInfo = () => {
    if (lastInfo) { nextStage(); return; }
    setInfoIdx(infoIdx + 1); setPhase("count"); setCountPick(null); setSel([]); setChecked(false);
  };

  if (phase === "reveal") {
    return (
      <FamilyReveal key={infoKey} frame={frame} head={head} keyName={infoKey}
        nextLabel={lastInfo ? (stage === 3 ? "See results" : "Next: flat side") : "Next key"} onNext={nextInfo} />
    );
  }

  const mini = <MiniCircle size={230} activeKey={infoKey} filled={filledKeys} />;

  if (phase === "count") {
    const rightCount = countFor(infoKey, st.side);
    const answerCount = (n) => {
      if (countPick !== null) return;
      setCountPick(n);
      setCountOk((o) => ({ ...o, [infoKey]: n === rightCount }));
      setCounts((c) => ({ ...c, [infoKey]: rightCount }));
    };
    const places = pillPlaces(8);
    return (
      <QuizStage rect={frame.rect} onBack={frame.onBack} exit={frame.exit}>
        <Panel size="full" src={frame.seatedSrc} scale={scale} label={st.title}>
          <Head {...head} />
          <div className="qz-body qz-ask" key={"count" + infoKey} data-qz="count">
            <div className="gm-q-row">
              {mini}
              <h2 className="qz-question is-long" data-qz="question">
                <Rich text={`How many ${accWord} does the key of ${infoKey} have?`} size={40} />
              </h2>
            </div>
            <div className="qz-row">
              {countPick !== null ? (
                <>
                  <Feedback right={countPick === rightCount}>{countPick === rightCount ? "Correct" : `It has ${rightCount}`}</Feedback>
                  <PanelButton raw="Next" onClick={() => setPhase("notes")} autoFocus />
                </>
              ) : <div className="qz-hint" />}
            </div>
          </div>
        </Panel>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((n, i) => {
          let state = "", badge = null;
          if (countPick !== null) {
            if (n === rightCount) { state = "right"; badge = "check"; }
            else if (n === countPick) { state = "wrong"; badge = "cross"; }
            else state = "dim";
          }
          return <Pill key={n} raw={String(n)} place={places[i]} variant="note" state={state} badge={badge}
            disabled={countPick !== null} onClick={() => answerCount(n)} />;
        })}
      </QuizStage>
    );
  }

  /* which notes, in order: only the sharps, or only the flats */
  const noteChoices = LETTERS.map((l) => l + (st.side === "sharp" ? "#" : "b"));
  const notePlaces = pillPlaces(noteChoices.length);
  const toggle = (o) => { if (!checked) setSel((s) => (s.includes(o) ? s.filter((x) => x !== o) : [...s, o])); };
  const check = () => { setNotesOk((o) => ({ ...o, [infoKey]: arraysEqual(sel, answerNotes) })); setChecked(true); };
  const right = checked && notesOk[infoKey];
  const orderOnly = checked && !right && arraysEqual(sel.slice().sort(), answerNotes.slice().sort());
  const question = answerNotes.length === 0 && infoKey === "C"
    ? "Which notes are sharp or flat in C? Tap none, then Check."
    : `Which notes are ${st.side} in ${infoKey}? Tap every one.`;

  return (
    <QuizStage rect={frame.rect} onBack={frame.onBack} exit={frame.exit}>
      <Panel size="full" src={frame.seatedSrc} scale={scale} label={st.title}>
        <Head {...head} />
        <div className="qz-body qz-ask" key={"notes" + infoKey} data-qz="notes">
          <div className="gm-q-row">
            {mini}
            <h2 className="qz-question is-long" data-qz="question"><Rich text={question} size={40} /></h2>
          </div>
          <div className="qz-row">
            {!checked ? (
              <>
                <div className="qz-hint">{answerNotes.length > 0 ? NEW.inOrder : ""}</div>
                <PanelButton raw="Check Answer" onClick={check} />
              </>
            ) : (
              <>
                <Feedback right={right}>
                  {right ? "Correct" : (
                    <>
                      {orderOnly ? NEW.wrongOrder : ""}Correct: {answerNotes.length ? <Rich text={answerNotes.join(", ")} size={30} /> : "none"}
                    </>
                  )}
                </Feedback>
                <PanelButton raw="Next" onClick={() => setPhase("reveal")} autoFocus />
              </>
            )}
          </div>
        </div>
      </Panel>
      {noteChoices.map((o, i) => {
        const p = multiPillState(o, sel, answerNotes, checked, true);
        const word = p.state === "right" ? ", correct" : p.state === "wrong" ? ", not correct" : p.state === "missed" ? ", this was part of the answer"
          : p.state === "order" ? ", right note, wrong place" : "";
        return (
          <Tile key={o} x={notePlaces[i].side === "left" ? 150 : 1250} y={notePlaces[i].y}
            state={p.state} badge={p.badge} aria-pressed={p.pressed} disabled={checked}
            label={said(o) + word + (typeof p.badge === "number" ? ", number " + p.badge : "")}
            onClick={() => toggle(o)}>
            <Rich text={o} size={46} />
          </Tile>
        );
      })}
    </QuizStage>
  );
}

/* ---------- pass the key ---------- */

function PassKey({ frame }) {
  const [side, setSide] = useState("sharp");
  const [idx, setIdx] = useState(0); // we are finding path[idx + 1]
  const [filled, setFilled] = useState({ C: true });
  const [token, setToken] = useState("C");
  const [fin, setFin] = useState(null); // null | "side" | "all"
  const [scene, playScene, endScene] = useReward();
  const path = side === "sharp" ? PATH_SHARP : PATH_FLAT;
  const from = path[idx], target = path[idx + 1];
  const scale = frame.rect.w / GEO.w;

  const solved = () => {
    setFilled((f) => ({ ...f, [target]: true }));
    setToken(target);
    playTone(scaleFreqs(target)[0]); // one soft tone, only after a right answer
  };
  const log = frame.onLog;
  const next = () => {
    if (idx + 2 >= path.length) { setFin(side === "sharp" ? "side" : "all"); if (side === "flat" && log) log({ type: "pass_key_complete" }); playScene(); }
    else setIdx(idx + 1);
  };
  const startFlat = () => { setSide("flat"); setIdx(0); setToken("C"); setFin(null); };
  const again = () => {
    setSide("sharp"); setIdx(0); setFilled({ C: true }); setToken("C"); setFin(null);
    if (log) log({ type: "pass_key_start" });
  };

  if (scene) return <RewardScene kind={scene} rect={frame.rect} onDone={endScene} />;
  if (fin) {
    return (
      <QuizStage rect={frame.rect} onBack={frame.onBack}>
        <RingCircle src={frame.seatedSrc} scale={scale}
          look={(k) => (filled[k] ? { lit: k === token } : { show: "dot" })}>
          <div className="rc-center" data-qz="pass-done">
            <div className="rc-sub">Pass the key</div>
            <div className="rc-mid">{fin === "side" ? "Side done" : "All done"}</div>
          </div>
        </RingCircle>
        {fin === "side"
          ? <Pill raw="Next: flat side" place={{ side: "left", y: 257 }} variant="long" state="selected" onClick={startFlat} />
          : <Pill raw="Play again" place={{ side: "left", y: 257 }} variant="long" state="selected" onClick={again} />}
        <Pill raw="Back" place={{ side: "right", y: 257 }} variant="long" onClick={frame.exit.onClick} />
      </QuizStage>
    );
  }
  const filledKeys = CIRCLE_ORDER.filter((k) => filled[k]);
  return (
    <HandStep
      key={side + target}
      frame={frame}
      head={{ kicker: "Pass the key", title: side === "sharp" ? "Sharp side" : "Flat side", done: idx + 1, total: path.length - 1 }}
      mini={<MiniCircle size={216} filled={filledKeys} target={filled[target] ? null : target} token={token} label="The circle so far" />}
      prev={from} target={target} side={side}
      nextLabel={idx + 2 >= path.length ? "Done" : "Next key"} onSolved={solved} onNext={next}
    />
  );
}

/* ---------- rebuild the broken circle ---------- */

function pickMissing() {
  const all = [...PATH_SHARP.slice(1), ...PATH_FLAT.slice(1)];
  for (let tries = 0; tries < 200; tries++) {
    const pool = all.slice().sort(() => Math.random() - 0.5);
    const chosen = [];
    for (const k of pool) {
      if (chosen.length === 4) break;
      const adj = chosen.some((c) => prevKey(c) === k || prevKey(k) === c);
      if (!adj) chosen.push(k);
    }
    if (chosen.length === 4) return chosen;
  }
  return ["G", "A", "F", "Eb"];
}

function Rebuild({ frame }) {
  const [missing, setMissing] = useState(() => pickMissing());
  const [filled, setFilled] = useState({});
  const [open, setOpen] = useState(null);
  const startFilled = (m) => Object.fromEntries(CIRCLE_ORDER.filter((k) => !m.includes(k)).map((k) => [k, true]));
  const fl = { ...startFilled(missing), ...filled };
  const left = missing.filter((k) => !fl[k]);
  const marks = Object.fromEntries(missing.map((k, i) => [k, String(i + 1)]));
  const scale = frame.rect.w / GEO.w;

  const log = frame.onLog;
  const round = () => { setMissing(pickMissing()); setFilled({}); setOpen(null); if (log) log({ type: "rebuild_start" }); };

  if (open) {
    return (
      <HandStep
        key={open}
        frame={{ ...frame, exit: { label: "Circle", onClick: () => setOpen(null) } }}
        head={{ kicker: "Rebuild the circle", title: `Slot ${missing.indexOf(open) + 1}`, done: 4 - left.length, total: 4 }}
        mini={<MiniCircle size={216} filled={CIRCLE_ORDER.filter((k) => fl[k])} target={fl[open] ? null : open} marks={marks} label="The circle so far" />}
        prev={prevKey(open)} target={open} side={sideOf(open)}
        nextLabel="Back to the circle" onNext={() => setOpen(null)}
        onSolved={() => { setFilled((f) => ({ ...f, [open]: true })); if (left.length === 1 && log) log({ type: "rebuild_complete" }); }}
      />
    );
  }
  const places = pillPlaces(4);
  return (
    <QuizStage rect={frame.rect} onBack={frame.onBack} exit={frame.exit}>
      <RingCircle src={frame.seatedSrc} scale={scale}
        look={(k) => (fl[k] ? {} : { show: "mark", mark: marks[k], onTap: () => setOpen(k), label: `Fix slot ${marks[k]}` })}>
        <div className="rc-center" data-qz="rebuild">
          <div className="rc-sub">Rebuild the circle</div>
          {left.length > 0 ? (
            <>
              <div className="rc-mid gm-mid-small">Tap a number to fix that slot.</div>
              <div className="rc-sub" data-qz="count">{4 - left.length}{NEW.ofWord}4</div>
            </>
          ) : <div className="rc-mid">Circle rebuilt!</div>}
        </div>
      </RingCircle>
      {left.length > 0 ? missing.map((k, i) => (
        <Pill key={k} raw={String(i + 1)} place={places[i]} variant="note" state={fl[k] ? "right" : ""} badge={fl[k] ? "check" : null}
          disabled={!!fl[k]} onClick={() => setOpen(k)} />
      )) : (
        <>
          <Pill raw="Another round" place={{ side: "left", y: 257 }} variant="long" state="selected" onClick={round} />
          <Pill raw="Back" place={{ side: "right", y: 257 }} variant="long" onClick={frame.exit.onClick} />
        </>
      )}
    </QuizStage>
  );
}

/* ---------- my stickers ---------- */

function MyStickers({ frame }) {
  const got = useMemo(() => readStickers(frame.owner), []); // eslint-disable-line react-hooks/exhaustive-deps
  const n = SCALE_ORDER_KEYS.filter((k) => got[k]).length;
  const scale = frame.rect.w / GEO.w;
  return (
    <QuizStage rect={frame.rect} onBack={frame.onBack} exit={frame.exit}>
      <Panel size="full" src={frame.seatedSrc} scale={scale} label="My stickers">
        <Head title="My stickers" done={n} total={15} />
        <div className="qz-body gm-stickers-body" data-qz="stickers">
          <div className="gm-stickers">
            {SCALE_ORDER_KEYS.map((k) => <Sticker key={k} k={k} size={124} earned={!!got[k]} />)}
          </div>
          <div className="gm-stickers-count">{n === 0 ? "Finish a key to earn your first sticker." : `${n} of 15 stickers`}</div>
        </div>
      </Panel>
    </QuizStage>
  );
}

/* ---------- the games hub ---------- */

const GAMES = [
  { id: "hand", label: "Fill the circle with your hand" },
  { id: "pass", label: "Pass the key" },
  { id: "rebuild", label: "Rebuild the circle" },
  { id: "stickers", label: "My stickers" },
];

export default function CircleGames({ rect, seatedSrc, onBack, onLog, studentName }) {
  const [view, setView] = useState("menu");
  const scale = rect.w / GEO.w;
  const menu = () => setView("menu");
  const go = (v) => {
    ensureCtx(); // inside the tap, so the sound is ready on iOS. Makes no sound.
    if (v === "pass" && onLog) onLog({ type: "pass_key_start" });
    if (v === "rebuild" && onLog) onLog({ type: "rebuild_start" });
    setView(v);
  };
  useEffect(() => () => stopScale(), []);

  const frame = { rect, seatedSrc, onBack, onLog, owner: studentName || "teacher", exit: { label: view === "stickers" ? "Back" : "Exit", onClick: menu } };
  if (view === "hand") return <HandFill frame={frame} />;
  if (view === "pass") return <PassKey frame={frame} />;
  if (view === "rebuild") return <Rebuild frame={frame} />;
  if (view === "stickers") return <MyStickers frame={frame} />;

  const places = pillPlaces(GAMES.length);
  return (
    <QuizStage rect={rect} onBack={onBack}>
      <Panel size="small" src={seatedSrc} scale={scale} label="Circle Games">
        <div className="qz-intro" data-qz="games-menu">
          <h2 className="qz-title">Circle Games</h2>
          <p className="qz-message">Choose a game</p>
        </div>
      </Panel>
      {GAMES.map((g, i) => <Pill key={g.id} raw={g.label} place={places[i]} variant="long" onClick={() => go(g.id)} />)}
    </QuizStage>
  );
}
