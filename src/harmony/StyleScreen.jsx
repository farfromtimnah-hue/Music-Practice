import { useState } from "react";
import Stage from "./Stage.jsx";
import { LEARNING_STYLE_QUIZ, STYLE_CHOICES, quizWinner } from "./session.js";

/* "How do you learn best?" and the 4 question quiz, in one panel. The
   choices, the questions, the answers and the way the quiz picks a style are
   today's (src/App.jsx, screens stylePick and quiz).

   Props
   - current: the style saved now, or null (it is marked when changing)
   - onChoose(style): a style was picked directly
   - onQuizDone(style): the quiz picked a style
   - onCancel: optional. Shown as Back when the student is changing a style
     they already have. */
export default function StyleScreen({ current, onChoose, onQuizDone, onCancel }) {
  const [quiz, setQuiz] = useState(null); // null, or the answers so far

  if (quiz) {
    const at = quiz.length;
    const q = LEARNING_STYLE_QUIZ[at];
    const answer = (style) => {
      const next = [...quiz, style];
      if (next.length < LEARNING_STYLE_QUIZ.length) { setQuiz(next); return; }
      onQuizDone(quizWinner(next));
    };
    return (
      <Stage tall wide label="Learning style quiz">
        <div className="hy-pips" role="img" aria-label={`Question ${at + 1} of ${LEARNING_STYLE_QUIZ.length}`}>
          {LEARNING_STYLE_QUIZ.map((_, i) => <span key={i} className={"hy-pip" + (i <= at ? " is-on" : "")} />)}
        </div>
        <p className="hy-kicker">How Do You Learn?</p>
        <h1 className="hy-h1" data-hy="quiz-q">{q.q}</h1>
        <div className="hy-opts" key={at}>
          {q.options.map((o) => (
            <button key={o.text} type="button" className="hy-opt is-plain" onClick={() => answer(o.style)}>{o.text}</button>
          ))}
        </div>
      </Stage>
    );
  }

  return (
    <Stage tall wide label="Learning style">
      <h1 className="hy-h1">How do you learn best?</h1>
      <p className="hy-note">Pick what feels most like you.</p>
      <div className="hy-opts">
        {STYLE_CHOICES.map((c) => (
          <button key={c.id} type="button" className={"hy-opt" + (current === c.id ? " is-on" : "")} aria-pressed={current === c.id}
            onClick={() => (c.id === "quiz" ? setQuiz([]) : onChoose(c.id))}>
            <b>{c.label}</b><span>{c.sub}</span>
          </button>
        ))}
      </div>
      {onCancel && <button type="button" className="hy-btn is-quiet" onClick={onCancel}>Back</button>}
    </Stage>
  );
}
