// Start Practice and Notas em Português: wording, grading and feedback, with no
// React. The questions themselves come from quizData.js (copied from App.jsx).
// Checked by scripts/check-preview-quizzes.mjs.
import { CIRCLE_ORDER, arraysEqual, portugueseMessage, practiceMessage } from "./quizData.js";

/* ---------- today's wording, exactly as it is written in src/App.jsx ----------
   The check script proves every one of these strings is in App.jsx. */
export const TODAY = {
  checkAnswer: "Check Answer",
  correct: "✓ Correct!",
  wrongMulti: "✗  Correct: ",
  wrongSingle: "✗  ",
  none: "None",
  next: "Next →",
  seeResults: "See Results →",
  nextKey: "Next Key →",
  tryPrefix: "Try ",
  againSuffix: " Again",
  backToCircle: "Back to Circle",
  keyOf: "Key of ",
  major: " Major",
  majorKey: "Major Key",
  ofTotalCorrect: " correct",
  stepPrefix: "Step ",
  stepSuffix: " of 3 — Key Signature",
  theorySection: "Chord Theory — All Keys",
  chordPrefix: "Chord ",
  chordMiddle: " of 7 — ",
  labelNav: "Key Navigation",
  labelTheory: "Chord Theory",
  labelChord: "Chord Quality",
  confirmed: "✓ Confirmed on the circle",
  findIt: "↓ Find it on the circle",
  isOnThe: " is on the ",
  neitherSide: "neither side (C — no accidentals)",
  sideSuffix: " side",
  withWord: " with ",
  accRight: "✓ The accidentals in ",
  accWrong: "↓ Accidentals in ",
  noSharpsOrFlats: "No sharps or flats",
  majorChords: "Major chords in every major key: 1, 4, 5",
  allChordsRight: "✓ All chords in ",
  allChordsWrong: "↓ All chords in ",
  stepBack: "← step back",
  fourChord: "= the 4 chord",
  stepForward: "step forward →",
  fiveChord: "= the 5 chord",
  ptTitle: "Notas em Português",
  ptChoose: "Choose a direction to practice",
  ptEnPt: "English → Português",
  ptEnPtSub: "C, D, E ... → Dó, Ré, Mi ...",
  ptPtEn: "Português → English",
  ptPtEnSub: "Dó, Ré, Mi ... → C, D, E ...",
  ptOfSeven: " of 7",
  ptRight: "Sim! ✓",
  ptWrong: "Quase! The answer was ",
  playAgain: "Play Again",
  switchMode: "Switch Mode",
  backToHome: "Back to Home",
};

// Wording that is new in this preview (not in today's app).
export const NEW = {
  backToMenu: "Back to menu",           // replaces "Back to Circle" and "Back to Home"
  inOrder: "Tap them in order",         // the order now counts
  wrongOrder: "Right notes, wrong order. ",
  ofWord: " of ",                       // the count, "3 of 11" (today shows 3/11)
};

/* ---------- showing text: no dashes, and marks are drawn in code ---------- */

// Each dash sentence gets a hand picked period, comma or colon.
export const DASH_FIXES = {
  "Neither — no sharps or flats": "Neither: no sharps or flats",
  "This key has no sharps or flats — tap Check Answer to confirm": "This key has no sharps or flats. Tap Check Answer to confirm",
  "Really strong. Keep going — it's sticking.": "Really strong. Keep going, it's sticking.",
  "Keep at it — every rep builds the memory.": "Keep at it, every rep builds the memory.",
  "Almost perfect — keep it up!": "Almost perfect, keep it up!",
  "Good effort — try again to lock it in.": "Good effort, try again to lock it in.",
  "Keep practicing — it gets easier!": "Keep practicing, it gets easier!",
  "neither side (C — no accidentals)": "neither side (C: no accidentals)",
};

const MARKS = { "✓": "check", "✗": "cross", "↓": "down" };

// Turns one of today's strings into what the preview shows:
// { text, icon, arrow }. icon is "check", "cross" or "down" (drawn in code).
// arrow is "left" or "right" when the string began or ended with an arrow.
// An arrow in the middle of a string stays, and is drawn in code where shown.
export function show(raw) {
  let text = String(raw);
  let icon = null;
  let arrow = null;
  if (DASH_FIXES[text]) text = DASH_FIXES[text];
  text = text.replace(/\s+[—–]\s+/g, ": ");
  text = text.replace(/[✓✗↓]/g, (m) => { icon = MARKS[m]; return ""; });
  if (/^\s*←/.test(text)) { arrow = "left"; text = text.replace(/^\s*←\s*/, ""); }
  if (/→\s*$/.test(text)) { arrow = "right"; text = text.replace(/\s*→\s*$/, ""); }
  return { text: text.replace(/\s+/g, " ").trim(), icon, arrow };
}

// How a note or sign is read aloud.
export function spoken(raw) {
  return show(raw).text
    .replace(/♯/g, "sharp").replace(/♭/g, "flat").replace(/→/g, "to")
    .replace(/\b([A-G])#(?![A-Za-z])/g, "$1 sharp").replace(/\b([A-G])b(?![A-Za-z])/g, "$1 flat");
}

/* ---------- Start Practice ---------- */

export const isMulti = (step) => step.type === "whichSelect" || step.type === "majorSelect";

// THE ONE DELIBERATE CHANGE from today's app: on "Which notes are sharp (or
// flat) in the key of ...", the order counts. The right order is the key's
// accidentalList, which is what step.correct already holds.
export function gradeStep(step, answer) {
  if (step.type === "whichSelect") return arraysEqual(answer, step.correct);
  if (step.type === "majorSelect") return arraysEqual(answer.slice().sort(), step.correct.slice().sort());
  return answer === step.correct;
}

// Right notes, but tapped in the wrong order.
export function onlyOrderWrong(step, answer) {
  return step.type === "whichSelect" && !arraysEqual(answer, step.correct) &&
    arraysEqual(answer.slice().sort(), step.correct.slice().sort());
}

// How one button of a "tap several" question looks.
// chosen: the taps so far, in the order they were tapped. ordered: the order counts.
// Returns { state, badge, pressed } for Pill in QuizKit.jsx.
export function multiPillState(opt, chosen, correct, answered, ordered) {
  const at = chosen.indexOf(opt);
  const isSel = at >= 0;
  const inCorrect = correct.includes(opt);
  const num = ordered && isSel ? at + 1 : null;
  if (!answered) return { state: isSel ? "selected" : "", badge: num ?? (isSel ? "check" : null), pressed: isSel };
  if (isSel && inCorrect) {
    if (ordered && correct[at] !== opt) return { state: "order", badge: num };
    return { state: "right", badge: num ?? "check" };
  }
  if (isSel) return { state: "wrong", badge: "cross" };
  if (inCorrect) return { state: "missed" };
  return { state: "dim" };
}

export function phaseOf(stepIdx) {
  return stepIdx < 3 ? "nav" : stepIdx === 3 ? "theory" : "chord";
}

export function sectionLabel(stepIdx, keyName) {
  const phase = phaseOf(stepIdx);
  if (phase === "nav") return TODAY.stepPrefix + (stepIdx + 1) + TODAY.stepSuffix;
  if (phase === "theory") return TODAY.theorySection;
  return TODAY.chordPrefix + (stepIdx - 3) + TODAY.chordMiddle + keyName + TODAY.major;
}

export function questionLabel(stepIdx) {
  const phase = phaseOf(stepIdx);
  return phase === "nav" ? TODAY.labelNav : phase === "theory" ? TODAY.labelTheory : TODAY.labelChord;
}

export function feedbackLine(step, answer, right) {
  if (right) return TODAY.correct;
  if (isMulti(step)) {
    const list = step.correct.length === 0 ? TODAY.none : step.correct.join(", ");
    return TODAY.wrongMulti + list;
  }
  return TODAY.wrongSingle + step.correct;
}

// The neighbours on today's 15 place circle: one step back and one step forward.
export function neighbours(keyName) {
  const i = CIRCLE_ORDER.indexOf(keyName);
  return { four: CIRCLE_ORDER[(i - 1 + 15) % 15], five: CIRCLE_ORDER[(i + 1) % 15] };
}

// The reinforcement shown after every answer. Four kinds, as in Reinforce.
//   circle: title, the circle with the key lit, and a sentence
//   which:  title, the accidentals in order (or "No sharps or flats"), the circle
//   major:  title, all seven chords with 1, 4 and 5 marked
//   chord:  title, all seven chords with the asked one marked
export function reinforcement(step, keyData, right) {
  const accWord = keyData.accidentalType === "sharp" ? "sharps" : keyData.accidentalType === "flat" ? "flats" : "sharps or flats";
  if (step.type === "side" || step.type === "count") {
    const side = keyData.side === "neither" ? TODAY.neitherSide : keyData.side + TODAY.sideSuffix;
    return {
      kind: "circle",
      title: right ? TODAY.confirmed : TODAY.findIt,
      key: keyData.name,
      sentence: [
        { text: keyData.name, strong: true },
        { text: TODAY.isOnThe },
        { text: side, strong: true },
        ...(keyData.accidentals > 0 ? [{ text: TODAY.withWord }, { text: keyData.accidentals + " " + accWord, strong: true }] : []),
      ],
    };
  }
  if (step.type === "whichSelect") {
    return {
      kind: "which",
      title: right ? TODAY.accRight + keyData.name : TODAY.accWrong + keyData.name + TODAY.major,
      key: keyData.name,
      list: keyData.accidentalList.slice(),
      empty: TODAY.noSharpsOrFlats,
    };
  }
  if (step.type === "majorSelect") {
    return { kind: "major", title: TODAY.majorChords, chords: keyData.chords, marked: [1, 4, 5] };
  }
  return {
    kind: "chord",
    title: (right ? TODAY.allChordsRight : TODAY.allChordsWrong) + keyData.name + TODAY.major,
    chords: keyData.chords,
    marked: [step.chordNum],
  };
}

export const qualityWord = (q) => (q === "dim" ? "dim" : q === "minor" ? "minor" : "Major");

export function practiceResults(results, total, keyName) {
  const correct = results.filter(Boolean).length;
  const p = Math.round((correct / total) * 100);
  return {
    keyLine: TODAY.keyOf + keyName + TODAY.major,
    score: p + "%",
    countLine: correct + NEW.ofWord + total + TODAY.ofTotalCorrect,
    message: practiceMessage(p),
    buttons: [
      { id: "next", label: TODAY.nextKey },
      { id: "again", label: TODAY.tryPrefix + keyName + TODAY.againSuffix },
      { id: "menu", label: NEW.backToMenu },
    ],
  };
}

/* ---------- Notas em Português ---------- */

export const PT_MODES = [
  { id: "en-pt", label: TODAY.ptEnPt, sub: TODAY.ptEnPtSub },
  { id: "pt-en", label: TODAY.ptPtEn, sub: TODAY.ptPtEnSub },
];

export const ptModeLabel = (mode) => (mode === "en-pt" ? TODAY.ptEnPt : TODAY.ptPtEn);

export function ptFeedback(step, right) {
  return right ? TODAY.ptRight : TODAY.ptWrong + step.correct;
}

export function ptResultsView(results, mode) {
  const correct = results.filter(Boolean).length;
  const pct = Math.round((correct / 7) * 100);
  return {
    title: TODAY.ptTitle,
    modeLine: ptModeLabel(mode),
    score: correct + "/7",
    pctLine: pct + "%",
    message: portugueseMessage(pct),
    buttons: [
      { id: "again", label: TODAY.playAgain },
      { id: "switch", label: TODAY.switchMode },
      { id: "menu", label: NEW.backToMenu },
    ],
  };
}
