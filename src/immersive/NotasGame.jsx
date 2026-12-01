import { useState } from "react";
import { GEO } from "./circleOrder.js";
import { buildPortugueseRound } from "./quizData.js";
import { PT_MODES, TODAY, ptFeedback, ptModeLabel, ptResultsView, show } from "./quizRules.js";
import { Dots, Panel, PanelButton, Pill, QuizStage, Rich, Shown, pillPlaces, pillVariant } from "./QuizKit.jsx";

/* Notas em Português. Two direction choices, then today's 7 questions, then
   today's results. The questions come from quizData.js; this file only draws
   the answer buttons, so a later level can ask the same questions another way.
   onLog (optional): today's log lines, pt_quiz_start and pt_quiz_complete. */

export default function NotasGame({ rect, seatedSrc, onBack, onLog }) {
  const [screen, setScreen] = useState("mode"); // mode, quiz, results
  const [mode, setMode] = useState(null);
  const [steps, setSteps] = useState([]);
  const [idx, setIdx] = useState(0);
  const [ans, setAns] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [results, setResults] = useState([]);
  const scale = rect.w / GEO.w;

  const start = (m) => {
    setMode(m); setSteps(buildPortugueseRound(m));
    setIdx(0); setAns(null); setAnswered(false); setResults([]);
    setScreen("quiz");
    if (onLog) onLog({ type: "pt_quiz_start", mode: m });
  };

  if (screen === "mode") {
    const places = pillPlaces(PT_MODES.length);
    return (
      <QuizStage rect={rect} onBack={onBack}>
        <Panel size="small" src={seatedSrc} scale={scale} label={TODAY.ptTitle}>
          <div className="qz-intro" data-qz="mode">
            <h2 className="qz-title" lang="pt">{TODAY.ptTitle}</h2>
            <p className="qz-message">{TODAY.ptChoose}</p>
          </div>
        </Panel>
        {PT_MODES.map((m, i) => (
          <Pill key={m.id} raw={m.label} sub={m.sub} place={places[i]} variant="mode" onClick={() => start(m.id)} />
        ))}
      </QuizStage>
    );
  }

  if (screen === "results") {
    const r = ptResultsView(results, mode);
    const act = { again: () => start(mode), switch: () => setScreen("mode"), menu: onBack };
    return (
      <QuizStage rect={rect} onBack={onBack}>
        <Panel size="small" src={seatedSrc} scale={scale} label="Results">
          <div className="qz-results is-tight" data-qz="results">
            <div className="qz-line" lang="pt">{r.title}</div>
            <div className="qz-line"><Rich text={r.modeLine} size={28} /></div>
            <div className="qz-score">{r.score}</div>
            <div className="qz-line">{r.pctLine}</div>
            <p className="qz-message">{show(r.message).text}</p>
            <div className="qz-btn-row">
              {r.buttons.map((b, i) => <PanelButton key={b.id} raw={b.label} quiet={i > 0} onClick={act[b.id]} />)}
            </div>
          </div>
        </Panel>
      </QuizStage>
    );
  }

  const step = steps[idx];
  const right = answered && ans === step.correct;
  const pick = (opt) => {
    if (answered) return;
    setAns(opt); setAnswered(true);
    setResults((r) => [...r, opt === step.correct]);
  };
  const next = () => {
    if (idx + 1 >= steps.length) {
      if (onLog) onLog({ type: "pt_quiz_complete", correct: results.filter(Boolean).length, total: 7 });
      setScreen("results");
      return;
    }
    setIdx(idx + 1); setAns(null); setAnswered(false);
  };
  const places = pillPlaces(step.options.length);
  const variant = pillVariant(step.options);

  return (
    <QuizStage rect={rect} onBack={onBack}>
      <Panel size="small" src={seatedSrc} scale={scale} label={TODAY.ptTitle}>
        <header className="qz-head is-plain">
          <div className="qz-head-left"><Rich text={ptModeLabel(mode)} size={26} /></div>
          <div className="qz-head-right">
            <span className="qz-count" data-qz="count">{idx + 1}{TODAY.ptOfSeven}</span>
            <Dots total={steps.length} at={idx} />
          </div>
        </header>
        <div className="qz-body qz-ask" key={idx}>
          <div className="qz-ask-mid">
            <h2 className="qz-question" data-qz="question"><Rich text={step.question} size={46} /></h2>
          </div>
          <div className="qz-row">
            {answered ? (
              <>
                <div className={"qz-feedback " + (right ? "is-right" : "is-wrong")} role="status" data-qz="feedback">
                  <Shown raw={ptFeedback(step, right)} size={30} />
                </div>
                <PanelButton raw={idx + 1 >= steps.length ? TODAY.seeResults : TODAY.next} onClick={next} autoFocus />
              </>
            ) : <div className="qz-hint" />}
          </div>
        </div>
      </Panel>
      {step.options.map((opt, i) => {
        let state = "";
        let badge = null;
        if (answered) {
          if (opt === step.correct) { state = "right"; badge = "check"; }
          else if (opt === ans) { state = "wrong"; badge = "cross"; }
          else state = "dim";
        }
        return <Pill key={opt} raw={opt} place={places[i]} variant={variant} state={state} badge={badge} disabled={answered} onClick={() => pick(opt)} />;
      })}
    </QuizStage>
  );
}

