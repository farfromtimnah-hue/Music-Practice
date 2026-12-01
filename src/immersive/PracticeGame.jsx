import { useEffect, useState } from "react";
import { GEO } from "./circleOrder.js";
import { KEYS, buildKeyRound, pickWeightedKey } from "./quizData.js";
import {
  NEW, TODAY, feedbackLine, gradeStep, isMulti, multiPillState, neighbours, onlyOrderWrong, practiceResults,
  qualityWord, questionLabel, reinforcement, sectionLabel, show,
} from "./quizRules.js";
import { ChordGrid, Dots, MiniCircle, Panel, PanelButton, Pill, QuizStage, Rich, Shown, pillPlaces, pillVariant } from "./QuizKit.jsx";

/* Start Practice. The questions, choices, round length, key weighting, score,
   results and feedback are today's app, from quizData.js and quizRules.js.
   One deliberate change: the sharps or flats must be tapped in order.

   Props: rect, seatedSrc, onBack, as for CircleGame.
   firstKey (optional): the key of the first round, for the preview only.
   lockedKey (optional): the teacher's locked key. While it is set every round
   uses it, exactly as startRound does in src/App.jsx.
   onLog (optional): called with today's log lines, round_start when a round
   begins and round_complete when its results show. */

function newRound(key) {
  return { key, steps: buildKeyRound(key) };
}

function Sentence({ parts }) {
  return (
    <p className="qz-sentence">
      {parts.map((p, i) => {
        const t = show(p.text).text;
        const lead = /^\s/.test(p.text) ? " " : "";
        const tail = /\s$/.test(p.text) ? " " : "";
        return p.strong ? <strong key={i}>{lead}<Rich text={t} size={30} />{tail}</strong> : <span key={i}>{lead}{t}{tail}</span>;
      })}
    </p>
  );
}

function Reinforce({ info, showStrip }) {
  if (info.kind === "major" || info.kind === "chord") {
    return (
      <div className="qz-rein qz-rein-chords">
        <div className="qz-rein-title"><Shown raw={info.title} size={28} /></div>
        <ChordGrid chords={info.chords} marked={info.marked} qualityWord={qualityWord} />
      </div>
    );
  }
  const near = neighbours(info.key);
  return (
    <div className="qz-rein qz-rein-circle">
      <MiniCircle activeKey={info.key} size={showStrip ? 204 : 244} />
      <div className="qz-rein-side">
        <div className="qz-rein-title"><Shown raw={info.title} size={28} /></div>
        {info.kind === "circle" && <Sentence parts={info.sentence} />}
        {info.kind === "which" && (
          info.list.length === 0 ? (
            <p className="qz-sentence"><strong>{info.empty}</strong></p>
          ) : (
            <ol className="qz-chips" aria-label="The right order">
              {info.list.map((a) => <li key={a} className="qz-chip"><Rich text={a} size={28} /></li>)}
            </ol>
          )
        )}
        {showStrip && (
          <div className="qz-strip">
            <div className="qz-strip-side">
              <span className="qz-strip-key"><Rich text={near.four} size={38} /></span>
              <span className="qz-strip-word"><Shown raw={TODAY.stepBack} size={22} /></span>
              <span className="qz-strip-word">{TODAY.fourChord}</span>
            </div>
            <div className="qz-strip-mid" aria-hidden="true">
              <svg viewBox="0 0 12 14" className="qz-tri"><path d="M11 1v12L1 7z" /></svg>
              <span><Rich text={info.key} size={30} /></span>
              <svg viewBox="0 0 12 14" className="qz-tri"><path d="M1 1v12l10-6z" /></svg>
            </div>
            <div className="qz-strip-side">
              <span className="qz-strip-key"><Rich text={near.five} size={38} /></span>
              <span className="qz-strip-word"><Shown raw={TODAY.stepForward} size={22} /></span>
              <span className="qz-strip-word">{TODAY.fiveChord}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PracticeGame({ rect, seatedSrc, onBack, firstKey, lockedKey, onLog }) {
  const [round, setRound] = useState(() => newRound(lockedKey || KEYS.find((k) => k.name === firstKey) || pickWeightedKey(undefined)));
  const [screen, setScreen] = useState("game");
  const [stepIdx, setStepIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [multi, setMulti] = useState([]);
  const [answered, setAnswered] = useState(false);
  const [results, setResults] = useState([]);
  const scale = rect.w / GEO.w;
  const { key, steps } = round;
  const total = steps.length;

  // The first round began when this screen opened.
  useEffect(() => { if (onLog) onLog({ type: "round_start", key: round.key.name }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const startRound = (keyOverride) => {
    const k = keyOverride || lockedKey || pickWeightedKey(key.name);
    if (onLog) onLog({ type: "round_start", key: k.name });
    setRound(newRound(k));
    setStepIdx(0); setSelected(null); setMulti([]); setAnswered(false); setResults([]);
    setScreen("game");
  };

  if (screen === "results") {
    const r = practiceResults(results, total, key.name);
    const act = { next: () => startRound(), again: () => startRound(key), menu: onBack };
    return (
      <QuizStage rect={rect} onBack={onBack}>
        <Panel size="full" src={seatedSrc} scale={scale} label="Results">
          <div className="qz-results" data-qz="results">
            <div className="qz-line"><Rich text={r.keyLine} size={30} /></div>
            <div className="qz-score">{r.score}</div>
            <div className="qz-line">{r.countLine}</div>
            <p className="qz-message">{show(r.message).text}</p>
            <div className="qz-btn-row">
              {r.buttons.map((b, i) => <PanelButton key={b.id} raw={b.label} quiet={i > 0} onClick={act[b.id]} />)}
            </div>
          </div>
        </Panel>
      </QuizStage>
    );
  }

  const step = steps[stepIdx];
  const many = isMulti(step);
  const answer = many ? multi : selected;
  const right = answered && gradeStep(step, answer);
  const ordered = step.type === "whichSelect";

  const pick = (opt) => {
    if (answered) return;
    setSelected(opt); setAnswered(true);
    setResults((r) => [...r, gradeStep(step, opt)]);
  };
  const toggle = (opt) => {
    if (answered || step.isNone) return;
    setMulti((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
  };
  const submit = () => {
    if (answered) return;
    setAnswered(true);
    setResults((r) => [...r, gradeStep(step, multi)]);
  };
  const next = () => {
    if (stepIdx + 1 >= total) {
      if (onLog) onLog({ type: "round_complete", key: key.name, correct: results.filter(Boolean).length, total });
      setScreen("results");
      return;
    }
    setStepIdx(stepIdx + 1); setSelected(null); setAnswered(false); setMulti([]);
  };

  const places = pillPlaces(step.options.length);
  const variant = pillVariant(step.options);
  const pillFor = (opt) => {
    if (many) {
      if (step.isNone) return { state: "off" };
      return multiPillState(opt, multi, step.correct, answered, ordered);
    }
    if (!answered) return { state: "" };
    if (opt === step.correct) return { state: "right", badge: "check" };
    if (opt === selected) return { state: "wrong", badge: "cross" };
    return { state: "dim" };
  };

  const question = show(step.question).text;
  const fb = answered ? feedbackLine(step, answer, right) : "";
  const orderNote = answered && onlyOrderWrong(step, multi);

  return (
    <QuizStage rect={rect} onBack={onBack}>
      <Panel size="full" src={seatedSrc} scale={scale} label={"Key of " + key.name + " Major"}>
        <header className="qz-head">
          <div className="qz-head-left">{show(sectionLabel(stepIdx, key.name)).text}</div>
          <div className="qz-head-key" data-qz="key" data-key={key.name}>
            <span className="qz-hero"><Rich text={key.name} size={78} /></span>
            <span className="qz-hero-sub">{TODAY.majorKey}</span>
          </div>
          <div className="qz-head-right">
            <span className="qz-count" data-qz="count">{stepIdx + 1}{NEW.ofWord}{total}</span>
            <Dots total={total} at={stepIdx} results={results} />
          </div>
        </header>

        {!answered ? (
          <div className="qz-body qz-ask" key={"ask" + stepIdx}>
            <div className="qz-ask-mid">
              <div className="qz-label">{questionLabel(stepIdx)}</div>
              <h2 className={"qz-question" + (question.length > 44 ? " is-long" : "")} data-qz="question">
                <Rich text={question} size={question.length > 44 ? 40 : 52} />
              </h2>
            </div>
            {many && (
              <div className="qz-row">
                <div className="qz-hint">{ordered && !step.isNone ? NEW.inOrder : ""}</div>
                <PanelButton raw={TODAY.checkAnswer} onClick={submit} />
              </div>
            )}
          </div>
        ) : (
          <div className="qz-body qz-done" key={"done" + stepIdx}>
            <h2 className="qz-question is-small" data-qz="question"><Rich text={question} size={30} /></h2>
            <div className="qz-row">
              <div className={"qz-feedback " + (right ? "is-right" : "is-wrong")} role="status" data-qz="feedback">
                <Shown raw={(orderNote ? "✗  " + NEW.wrongOrder : "") + (orderNote ? show(fb).text : fb)} size={30} />
              </div>
              <PanelButton raw={stepIdx + 1 >= total ? TODAY.seeResults : TODAY.next} onClick={next} autoFocus />
            </div>
            <Reinforce info={reinforcement(step, key, right)} showStrip={stepIdx === 2} />
          </div>
        )}
      </Panel>

      {step.options.map((opt, i) => {
        const p = pillFor(opt);
        return (
          <Pill key={opt} raw={opt} place={places[i]} variant={variant} state={p.state} badge={p.badge} pressed={p.pressed}
            disabled={answered || !!step.isNone} onClick={() => (many ? toggle(opt) : pick(opt))} />
        );
      })}
    </QuizStage>
  );
}

