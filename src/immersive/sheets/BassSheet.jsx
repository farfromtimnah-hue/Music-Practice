import { useState } from "react";
import Sheet from "../Sheet.jsx";
import { buildBassFindRound, buildBassNameRound, buildBassStringRound } from "../fretData.js";
import { BassFretboard } from "./Frets.jsx";
import { Mark } from "./ChordsSheet.jsx";
import "./frets.css";

/* Bass Fretboard: mode choice, study, quiz and results. The three quizzes,
   their questions, checking, scores and messages are today's (src/App.jsx,
   screens bassModeSelect, bassStudy, bassQuiz, bassResults). Nothing is logged. */

const MODES = [
  { id: "string", label: "String Names", sub: "Name each string: E · A · D · G" },
  { id: "find", label: "Find the Note", sub: "Tap the right fret on the right string" },
  { id: "name", label: "Name That Note", sub: "What note is this fret?" },
  { id: "study", label: "Study", sub: "See the whole neck with every note name" },
];
const modeLabel = (m) => (m === "string" ? "String Names" : m === "find" ? "Find the Note" : "Name That Note");
const build = (m) => (m === "string" ? buildBassStringRound() : m === "find" ? buildBassFindRound() : buildBassNameRound());
const message = (pct) => (pct === 100 ? "Perfect! You know the whole neck." : pct >= 80 ? "Really strong, it's clicking."
  : pct >= 60 ? "Good effort, run it again to lock it in." : "Keep at it, every rep builds the memory.");

function Bass({ onBack, onLog }) {
  const [screen, setScreen] = useState("modes"); // modes, study, quiz, results
  const [mode, setMode] = useState(null);
  const [steps, setSteps] = useState([]);
  const [idx, setIdx] = useState(0);
  const [ans, setAns] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [results, setResults] = useState([]);
  const [tap, setTap] = useState(null);

  const startQuiz = (m) => {
    setMode(m); setSteps(build(m)); setIdx(0); setAns(null); setAnswered(false); setResults([]); setTap(null);
    setScreen("quiz");
    if (onLog) onLog({ type: "bass_quiz_start", mode: m });
  };

  if (screen === "modes") {
    return (
      <div className="hx-col hx-center" data-fq="modes">
        <p className="hx-text">Pick a way to practice your bass.</p>
        <div className="fq-modes">
          {MODES.map((m) => (
            <button key={m.id} type="button" className="hx-btn is-stack" onClick={() => (m.id === "study" ? setScreen("study") : startQuiz(m.id))}>
              {m.label}<span className="hx-btn-sub">{m.sub}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (screen === "study") {
    return (
      <div className="fq is-stack" data-fq="study">
        <div className="fq-side">
          <div className="hx-label">Study</div>
          <p className="hx-text">Every note: low E on top, high G on bottom</p>
        </div>
        <div className="fq-board"><BassFretboard showLabels={true} /></div>
        <div className="fq-side">
          <p className="hx-quiet">Study the neck, then go quiz yourself.</p>
          <button type="button" className="hx-btn is-main" onClick={() => setScreen("modes")}><Mark name="left" />Back to Modes</button>
        </div>
      </div>
    );
  }

  if (screen === "results") {
    const correct = results.filter(Boolean).length;
    const total = steps.length;
    const pct = Math.round((correct / total) * 100);
    return (
      <div className="fq-results" data-fq="results">
        <div className="hx-label">{modeLabel(mode)}</div>
        <div className="hx-h is-huge" data-fq="score">{pct}%</div>
        <p className="hx-quiet">{correct} of {total} correct</p>
        <p className="hx-text">{message(pct)}</p>
        <div className="fq-btns">
          <button type="button" className="hx-btn is-main" onClick={() => startQuiz(mode)}>Play Again</button>
          <button type="button" className="hx-btn" onClick={() => setScreen("modes")}>Switch Mode</button>
          <button type="button" className="hx-btn" onClick={onBack}>Back to menu</button>
        </div>
      </div>
    );
  }

  const step = steps[idx];
  const isFind = mode === "find";
  const right = answered && results[idx];
  const answerWord = isFind ? step.note : step.correct;
  const pick = (opt) => { if (answered) return; setAns(opt); setAnswered(true); setResults((r) => [...r, opt === step.correct]); };
  const tapCell = (s, f) => { if (answered) return; setTap({ s, fret: f }); setAnswered(true); setResults((r) => [...r, s === step.stringIdx && f === step.fret]); };
  const next = () => {
    if (idx + 1 >= steps.length) {
      if (onLog) onLog({ type: "bass_quiz_complete", mode, correct: results.filter(Boolean).length, total: steps.length });
      setScreen("results");
      return;
    }
    setIdx(idx + 1); setAns(null); setAnswered(false); setTap(null);
  };

  return (
    <div className="fq" data-fq="quiz" data-mode={mode}>
      <div className="fq-side">
        <div className="fq-top">
          <button type="button" className="cg-plain" onClick={() => setScreen("modes")}><Mark name="left" />&nbsp;Exit</button>
          <span className="fq-count" data-fq="count">{idx + 1} of {steps.length}</span>
          <div className="hx-dots" aria-hidden="true">
            {steps.map((_, i) => <span key={i} className={"hx-dot" + (i < idx || (i === idx && answered) ? (results[i] ? " is-ok" : " is-no") : i === idx ? " is-cur" : "")} />)}
          </div>
        </div>
        <div className="hx-label">{modeLabel(mode)}</div>
        <h2 className="hx-h" data-fq="question">{step.question}</h2>
        {!isFind && (
          <div className="fq-opts">
            {step.options.map((opt) => {
              let cls = "";
              if (answered) { if (opt === step.correct) cls = " is-right"; else if (opt === ans) cls = " is-wrong"; }
              return <button key={opt} type="button" className={"hx-btn" + cls} disabled={answered} data-opt={opt} onClick={() => pick(opt)}>{opt}</button>;
            })}
          </div>
        )}
        {isFind && !answered && <p className="hx-quiet">Tap the fret on the fretboard</p>}
        {answered && (
          <div className="fq-after">
            <div className={"hx-feedback " + (right ? "is-right" : "is-wrong")} role="status" data-fq="feedback">
              {right ? <><Mark name="check" />Yes!</> : <><Mark name="cross" />Not quite. It's {answerWord}</>}
            </div>
            <button type="button" className="hx-btn is-main" onClick={next} autoFocus>
              {idx + 1 >= steps.length ? "See Results" : "Next"}<Mark name="right" />
            </button>
          </div>
        )}
      </div>
      <div className="fq-board">
        {mode === "string" && <BassFretboard glowString={step.stringIdx} showLabels={answered} />}
        {mode === "name" && <BassFretboard glowCell={{ s: step.stringIdx, fret: step.fret }} showLabels={answered} />}
        {isFind && (
          <BassFretboard
            onTap={answered ? null : tapCell}
            greenCell={answered ? { s: step.stringIdx, fret: step.fret } : null}
            redCell={answered && tap && !(tap.s === step.stringIdx && tap.fret === step.fret) ? tap : null}
            showLabels={answered} />
        )}
      </div>
    </div>
  );
}

// onLog (optional): today's log lines, bass_quiz_start and bass_quiz_complete.
export default function BassSheet({ onBack, seatedSrc, onLog }) {
  return (
    <Sheet title="Bass Fretboard" name="bass" onBack={onBack} seatedSrc={seatedSrc}>
      {(leave) => <Bass onBack={leave} onLog={onLog} />}
    </Sheet>
  );
}
