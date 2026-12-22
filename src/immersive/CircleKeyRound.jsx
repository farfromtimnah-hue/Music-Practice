import { useEffect, useRef, useState } from "react";
import { GEO } from "./circleOrder.js";
import { scaleByName, scaleMidis, PC, freqOfIndex } from "../circlefill/circleData.js";
import { ensureCtx, playTone } from "../circlefill/circleAudio.js";
import { Keyboard } from "../keyboard/KeyboardStudio.jsx";
import { countFor, notesFor } from "./CircleGames.jsx";
import { Icon, Panel, Pill, QuizStage, Rich, pillPlaces } from "./QuizKit.jsx";
import { LETTERS } from "../circlefill/circleData.js";
import "./games.css";

/* One key of Fill in the Circle, without the hand.
   Step 1: how many sharps (or flats). Step 2: name them in order.
   Step 3: the piano, right away. Play the seven notes of the major scale, going up.
   A wrong answer shows as wrong and is tried again. There is no Check or Next button.
   The count and the order of the sharps come from the hand game (countFor, notesFor).

   Props
   - frame: { rect, seatedSrc, onBack }, as for every question game
   - keyName: "G", "Bb", "F#" and so on
   - side: "sharp" or "flat"
   - kicker: a short line about where the student is, for example "Sharp side"
   - onDone(): after the seventh right note has shown for a moment */

const SAID = (n) => n[0] + (n[1] === "#" ? " sharp" : n[1] === "b" ? " flat" : "");
const HOLD_RIGHT = 450;   // how long a right count stays on screen before the names
const HOLD_WRONG = 900;   // how long a wrong answer stays marked
const HOLD_DONE = 1300;   // how long the finished scale stays on screen

// The seven notes of the major scale, spelled the key's own way (E# is the white F key).
export const scaleSeven = (keyName) => scaleByName(keyName).notes.slice(0, 7);

function Header({ kicker, title, done, total }) {
  return (
    <header className="qz-head is-plain gm-head">
      <div className="qz-head-left">
        {kicker && <span className="gm-kicker">{kicker}</span>}
        <span className="gm-head-title">{title}</span>
      </div>
      <div className="qz-head-right">
        <span className="qz-count" data-qz="count-of">{done} of {total}</span>
      </div>
    </header>
  );
}

export default function CircleKeyRound({ frame, keyName, side, kicker, onDone }) {
  const rightCount = countFor(keyName, side);
  const answerNotes = notesFor(keyName, side);
  const accWord = side === "sharp" ? "sharps" : "flats";
  const scale = frame.rect.w / GEO.w;
  const seven = scaleSeven(keyName);
  const shape = scaleMidis(keyName).slice(0, 7); // only to choose which part of the piano to draw

  const [phase, setPhase] = useState("count"); // count | names | piano
  const [countRight, setCountRight] = useState(false);
  const [countBad, setCountBad] = useState([]);
  const [named, setNamed] = useState([]);
  const [nameBad, setNameBad] = useState(null);
  const [played, setPlayed] = useState([]); // { midi, label }
  const [pianoBad, setPianoBad] = useState(null); // a key index, or null
  const [finished, setFinished] = useState(false);
  const timers = useRef([]);
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /* ---------- 1. how many ---------- */
  if (phase === "count") {
    const places = pillPlaces(8);
    const pick = (n) => {
      if (countRight) return;
      if (n !== rightCount) {
        setCountBad((b) => (b.includes(n) ? b : [...b, n]));
        return;
      }
      setCountRight(true);
      if (rightCount === 0) { setPhase("piano"); return; }
      later(() => setPhase("names"), HOLD_RIGHT);
    };
    return (
      <QuizStage rect={frame.rect} onBack={frame.onBack}>
        <Panel size="full" src={frame.seatedSrc} scale={scale} label={"How many " + accWord}>
          <Header kicker={kicker} title={"Key of " + keyName.replace("#", " sharp").replace(/^(.)b$/, "$1 flat")} done={0} total={7} />
          <div className="qz-body qz-ask" data-qz="count" data-key={keyName}>
            <div className="gm-q-row">
              <h2 className="qz-question is-long" data-qz="question">
                <Rich text={`How many ${accWord} does the key of ${keyName} have?`} size={44} />
              </h2>
            </div>
            <div className="qz-row">
              {countRight
                ? <div className="qz-feedback is-right" role="status"><span className="qz-shown"><Icon name="check" /><span>Right</span></span></div>
                : countBad.length > 0
                  ? <div className="qz-feedback is-wrong" role="status"><span className="qz-shown"><Icon name="cross" /><span>Not that one. Try again.</span></span></div>
                  : <div className="qz-hint" />}
            </div>
          </div>
        </Panel>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((n, i) => {
          const state = n === rightCount && countRight ? "right" : countBad.includes(n) ? "wrong" : "";
          const badge = state === "right" ? "check" : state === "wrong" ? "cross" : null;
          return <Pill key={n} raw={String(n)} place={places[i]} variant="note" state={state} badge={badge}
            disabled={countRight || countBad.includes(n)} onClick={() => pick(n)} />;
        })}
      </QuizStage>
    );
  }

  /* ---------- 2. which ones, in order ---------- */
  if (phase === "names") {
    const choices = LETTERS.map((l) => l + (side === "sharp" ? "#" : "b"));
    const places = pillPlaces(choices.length);
    const pick = (o) => {
      if (named.includes(o) || nameBad) return;
      if (o !== answerNotes[named.length]) {
        setNameBad(o);
        later(() => setNameBad(null), HOLD_WRONG);
        return;
      }
      const next = [...named, o];
      setNamed(next);
      if (next.length === answerNotes.length) setPhase("piano");
    };
    return (
      <QuizStage rect={frame.rect} onBack={frame.onBack}>
        <Panel size="full" src={frame.seatedSrc} scale={scale} label={"Name the " + accWord}>
          <Header kicker={kicker} title={"Key of " + keyName.replace("#", " sharp").replace(/^(.)b$/, "$1 flat")} done={named.length} total={answerNotes.length} />
          <div className="qz-body qz-ask" data-qz="names" data-key={keyName}>
            <div className="gm-q-row">
              <h2 className="qz-question is-long" data-qz="question">
                <Rich text={`Name the ${accWord} in order. ${named.length} of ${answerNotes.length}.`} size={44} />
              </h2>
            </div>
            <div className="qz-row">
              {nameBad
                ? <div className="qz-feedback is-wrong" role="status"><span className="qz-shown"><Icon name="cross" /><span>Not that one. Try again.</span></span></div>
                : <div className="qz-hint" />}
            </div>
          </div>
        </Panel>
        {choices.map((o, i) => {
          const at = named.indexOf(o);
          const state = at >= 0 ? "right" : nameBad === o ? "wrong" : "";
          const badge = at >= 0 ? at + 1 : nameBad === o ? "cross" : null;
          return <Pill key={o} raw={o} place={places[i]} variant="note" state={state} badge={badge}
            disabled={at >= 0} onClick={() => pick(o)} />;
        })}
      </QuizStage>
    );
  }

  /* ---------- 3. the piano ---------- */
  const lit = new Map(played.map((p) => [p.midi, { label: p.label, finger: "" }]));
  const press = (midi) => {
    if (finished) return;
    ensureCtx();
    playTone(freqOfIndex(midi));
    const want = seven[played.length];
    if (midi % 12 !== PC[want] % 12) {
      setPianoBad(midi);
      later(() => setPianoBad(null), HOLD_WRONG);
      return;
    }
    setPianoBad(null);
    const next = [...played, { midi, label: want }];
    setPlayed(next);
    if (next.length === seven.length) {
      setFinished(true);
      later(onDone, HOLD_DONE);
    }
  };
  return (
    <QuizStage rect={frame.rect} onBack={frame.onBack}>
      <Panel size="full" src={frame.seatedSrc} scale={scale} label={"Play the scale of " + keyName}>
        <Header kicker={kicker} title={"Key of " + keyName.replace("#", " sharp").replace(/^(.)b$/, "$1 flat")} done={played.length} total={7} />
        <div className="qz-body qz-ask" data-qz="piano" data-key={keyName} data-played={played.map((p) => p.label).join(" ")}>
          <h2 className="qz-question is-long kr-ask" data-qz="question">
            <Rich text={`Play the ${keyName} major scale, going up.`} size={40} />
          </h2>
          <div className="kr-strip" aria-label={played.length ? "Played so far: " + played.map((p) => SAID(p.label)).join(", ") : "Nothing played yet"}>
            {seven.map((_, i) => (
              <span key={i} className={"kr-slot" + (played[i] ? " is-set" : "")} aria-hidden="true">
                {played[i] ? <Rich text={played[i].label} size={42} /> : ""}
              </span>
            ))}
          </div>
          <div className="qz-row kr-msg">
            {finished
              ? <div className="qz-feedback is-right" role="status" data-qz="feedback"><span className="qz-shown"><Icon name="check" /><span>All seven right</span></span></div>
              : pianoBad !== null
                ? <div className="qz-feedback is-wrong" role="status" data-qz="feedback"><span className="qz-shown"><Icon name="cross" /><span>Not that key. Try again.</span></span></div>
                : <div className="qz-hint" />}
          </div>
          <div className="kr-kb">
            <Keyboard lit={lit} accent="#acd6ef" tap={press} span={[Math.min(...shape), Math.max(...shape)]} wrong={pianoBad === null ? null : new Set([pianoBad])} />
          </div>
        </div>
      </Panel>
    </QuizStage>
  );
}
