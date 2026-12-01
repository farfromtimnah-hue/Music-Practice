import { useEffect, useState } from "react";
import Sheet from "../Sheet.jsx";
import { GUITAR_CHORDS, arraysEqual, shuffle } from "../fretData.js";
import { ChordDiagram, InteractiveFretboard } from "./Frets.jsx";
import "./frets.css";

/* Chord Diagrams, with its results. The chords, the order (shuffled), the
   checking, the four tallies and the buttons are today's (src/App.jsx, screens
   chordQuiz and cdResults). onLog (optional) is given today's log lines:
   chord_quiz_start when a quiz begins, and chord_quiz_complete when it ends
   (with "correct" when it ends on Next, without it when it ends on Skip, as today). */

export const Mark = ({ name }) => (
  <svg className="hx-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    {name === "check" && <path d="M4 12.5l5 5L20 6.5" />}
    {name === "cross" && <path d="M6 6l12 12M18 6L6 18" />}
    {name === "right" && <path d="M4 12h15M12.5 5.5L19 12l-6.5 6.5" />}
    {name === "left" && <path d="M20 12H5M11.5 5.5L5 12l6.5 6.5" />}
  </svg>
);

const start = () => ({ queue: shuffle(GUITAR_CHORDS), idx: 0, tapped: [], phase: "quiz", feedback: null, correct: [], wrong: [], notYet: [], skipped: [], done: false });

function ChordQuiz({ onBack, onLog }) {
  const [st, setSt] = useState(start);
  useEffect(() => { if (onLog) onLog({ type: "chord_quiz_start" }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch) => setSt((s) => ({ ...s, ...patch }));
  const { queue, idx, tapped, phase, feedback, correct, wrong, notYet, skipped } = st;
  const chord = queue[idx];

  const advance = (extra = {}) => {
    const next = idx + 1;
    if (next >= queue.length) {
      if (onLog) onLog(extra.skipped ? { type: "chord_quiz_complete" } : { type: "chord_quiz_complete", correct: correct.length });
      setSt((s) => ({ ...s, ...extra, done: true }));
    }
    else setSt((s) => ({ ...s, ...extra, idx: next, tapped: [], phase: "quiz", feedback: null }));
  };
  const tap = (str, fret) => {
    if (phase !== "quiz") return;
    const key = `${str}-${fret}`;
    set({ tapped: tapped.includes(key) ? tapped.filter((k) => k !== key) : [...tapped, key] });
  };
  const check = () => {
    if (phase !== "quiz") return;
    const expected = chord.frets.map((f, s) => (f > 0 ? `${s}-${f}` : null)).filter(Boolean).sort();
    const ok = arraysEqual(expected, [...tapped].sort());
    set({ ...(ok ? { correct: [...correct, chord.name] } : { wrong: [...wrong, chord.name] }), feedback: ok ? "correct" : "wrong", phase: "revealed" });
  };
  const showMe = () => { if (phase === "quiz") set({ notYet: [...notYet, chord.name], feedback: "showme", phase: "revealed" }); };
  const skip = () => { if (phase === "quiz") advance({ skipped: [...skipped, chord.name] }); };

  if (st.done) {
    const groups = [
      ["Correct", correct, "is-ok", "check"],
      ["Incorrect", wrong, "is-no", "cross"],
      ["Not yet learned: keep practicing", notYet, "", null],
      ["Skipped", skipped, "", null],
    ];
    return (
      <div className="fq-results" data-fq="results">
        <div className="fq-tally">
          <span><strong>{correct.length}</strong>correct</span>
          <span><strong>{wrong.length}</strong>incorrect</span>
          <span><strong>{notYet.length}</strong>not yet learned</span>
          <span><strong>{skipped.length}</strong>skipped</span>
        </div>
        {groups.map(([label, list, cls, mark]) => list.length > 0 && (
          <section key={label} className="fq-section">
            <div className="hx-label">{label}</div>
            <div className="hx-chips">{list.map((n) => <span key={n} className={"hx-chip " + cls}>{mark && <Mark name={mark} />}&nbsp;{n}</span>)}</div>
          </section>
        ))}
        <div className="fq-btns">
          <button type="button" className="hx-btn is-main" onClick={() => { setSt(start()); if (onLog) onLog({ type: "chord_quiz_start" }); }}>Play Again</button>
          <button type="button" className="hx-btn" onClick={onBack}>Back to menu</button>
        </div>
      </div>
    );
  }

  const last = idx + 1 >= queue.length;
  return (
    <div className="fq" data-fq="quiz" data-chord={chord.name}>
      <div className="fq-side">
        <div className="fq-top">
          <span className="fq-count" data-fq="count">{idx + 1} of {queue.length}</span>
          <div className="hx-dots" aria-hidden="true">
            {queue.map((c, i) => {
              let cls = "";
              if (i < idx) cls = correct.includes(c.name) ? " is-ok" : (notYet.includes(c.name) || skipped.includes(c.name)) ? " is-skip" : " is-no";
              else if (i === idx) cls = " is-cur";
              return <span key={i} className={"hx-dot" + cls} />;
            })}
          </div>
        </div>
        <h2 className="hx-h is-huge" data-fq="name">{chord.name}</h2>
        {phase === "quiz" ? (
          <>
            <p className="hx-text">Tap where your fingers go</p>
            <div className="fq-btns">
              <button type="button" className="hx-btn is-main" onClick={check}>Check Answer</button>
              <button type="button" className="hx-btn" onClick={showMe}>Show Me</button>
              <button type="button" className="hx-btn" onClick={skip}>Skip</button>
            </div>
          </>
        ) : (
          <>
            <div className={"hx-feedback " + (feedback === "correct" ? "is-right" : "is-wrong")} role="status" data-fq="feedback">
              {feedback === "correct" ? <><Mark name="check" />Nailed it!</>
                : feedback === "showme" ? "Here it is. Practice this one:"
                : <><Mark name="cross" />Not quite. Here's the chord:</>}
            </div>
            <div className="fq-btns">
              <button type="button" className="hx-btn is-main" onClick={() => advance()} autoFocus>
                {last ? "See Results" : "Next"}<Mark name="right" />
              </button>
            </div>
          </>
        )}
      </div>
      <div className="fq-board">
        {phase === "quiz" ? <InteractiveFretboard tapped={tapped} onTap={tap} /> : <ChordDiagram chord={chord} />}
      </div>
    </div>
  );
}

export default function ChordsSheet({ onBack, seatedSrc, onLog }) {
  return (
    <Sheet title="Chord Diagrams" name="chords" onBack={onBack} seatedSrc={seatedSrc}>
      {(leave) => <ChordQuiz onBack={leave} onLog={onLog} />}
    </Sheet>
  );
}
