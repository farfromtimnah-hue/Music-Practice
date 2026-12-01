// Checks the preview's Start Practice and Notas em Português against today's app.
// Run: node scripts/check-preview-quizzes.mjs
//  1. src/immersive/quizData.js is still a character for character copy of src/App.jsx.
//  2. Every piece of wording the preview says is "today's" is really in src/App.jsx.
//  3. Many random rounds are valid: every correct answer is among its options.
//  4. The sharps and flats question is graded IN ORDER (the key's accidentalList).
//  5. Nothing the preview shows has a long dash or a raw mark character.
import { readFileSync } from "node:fs";
import { APP_PATH, OUT_PATH, build } from "./extract-preview-quizzes.mjs";
import {
  KEYS, CIRCLE_ORDER, NOTE_NAMES, arraysEqual, buildKeyRound, buildPortugueseRound, pickWeightedKey,
  practiceMessage, portugueseMessage,
} from "../src/immersive/quizData.js";
import {
  TODAY, NEW, DASH_FIXES, PT_MODES, show, spoken, isMulti, gradeStep, onlyOrderWrong, feedbackLine, neighbours,
  reinforcement, practiceResults, ptFeedback, ptResultsView, sectionLabel, questionLabel,
} from "../src/immersive/quizRules.js";

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; if (fails <= 40) console.log("FAIL:", msg); } };
const app = readFileSync(APP_PATH, "utf8");

/* 1. the copied data */
ok(build(app) === readFileSync(OUT_PATH, "utf8"), "quizData.js is out of date. Run: node scripts/extract-preview-quizzes.mjs");
ok(KEYS.length === 15 && CIRCLE_ORDER.length === 15 && NOTE_NAMES.length === 7, "15 keys, 15 circle places, 7 note names");

/* 2. the wording */
for (const [name, text] of Object.entries(TODAY)) ok(app.includes(text), `TODAY.${name} is not in App.jsx: "${text}"`);
for (const text of Object.keys(DASH_FIXES)) ok(app.includes(text), `a dash fix is for text that is not in App.jsx: "${text}"`);
for (const fixed of Object.values(DASH_FIXES)) ok(!/[—–]/.test(fixed), `a dash fix still has a dash: "${fixed}"`);
for (const [name, text] of Object.entries(NEW)) ok(!/[—–]/.test(text), `NEW.${name} has a dash`);

/* 5. helper: what the screen would show */
const clean = (raw, where) => {
  const s = show(raw);
  ok(!/[—–]/.test(s.text), `${where}: a dash is shown in "${s.text}"`);
  ok(!/[✓✗↓←]/.test(s.text), `${where}: a raw mark is shown in "${s.text}"`);
  ok(!/→\s*$/.test(s.text) && !/^\s*→/.test(s.text), `${where}: an arrow is left at the edge of "${s.text}"`);
  ok(!/[—–✓✗↓←→♯♭]/.test(spoken(raw)), `${where}: the spoken text has a symbol: "${spoken(raw)}"`);
  return s.text;
};
Object.entries(TODAY).forEach(([n, t]) => clean(t, "TODAY." + n));

/* 3 and 4. random rounds of Start Practice */
const ROUNDS = 300;
const TYPES = ["side", "count", "whichSelect", "majorSelect", ...Array(7).fill("chord")];
const SIDE = { sharp: "Sharp side ♯", flat: "Flat side ♭", neither: "Neither — no sharps or flats" };
for (const key of KEYS) {
  for (let r = 0; r < ROUNDS; r++) {
    const steps = buildKeyRound(key);
    ok(steps.length === 11, `${key.name}: a round has 11 questions`);
    ok(steps.map((s) => s.type).join() === TYPES.join(), `${key.name}: question order`);
    const chordNums = steps.slice(4).map((s) => s.chordNum).sort().join();
    ok(chordNums === "1,2,3,4,5,6,7", `${key.name}: each of the 7 chords is asked once`);
    steps.forEach((step, i) => {
      const where = `${key.name} question ${i + 1}`;
      ok(new Set(step.options).size === step.options.length, `${where}: an option is repeated`);
      clean(step.question, where);
      step.options.forEach((o) => clean(o, where));
      clean(sectionLabel(i, key.name), where);
      ok(typeof questionLabel(i) === "string", `${where}: label`);
      if (isMulti(step)) {
        ok(step.correct.every((c) => step.options.includes(c)), `${where}: a correct answer is not among the options`);
        ok(gradeStep(step, step.correct.slice()) === true, `${where}: the right answer is graded right`);
        ok(gradeStep(step, [...step.correct, step.options.find((o) => !step.correct.includes(o))]) === false, `${where}: an extra note is graded wrong`);
      } else {
        ok(step.options.includes(step.correct), `${where}: the correct answer is not among the options`);
        ok(step.options.length === (step.type === "side" ? 3 : 4), `${where}: number of options`);
        ok(gradeStep(step, step.correct) === true, `${where}: the right answer is graded right`);
        step.options.filter((o) => o !== step.correct).forEach((o) => ok(gradeStep(step, o) === false, `${where}: "${o}" is graded right`));
      }
      if (step.type === "side") ok(step.correct === SIDE[key.side], `${where}: side`);
      if (step.type === "count") ok(step.correct === String(key.accidentals), `${where}: count`);
      if (step.type === "whichSelect") {
        // the order counts, and it is the order of the key's accidentalList
        ok(arraysEqual(step.correct, key.accidentalList), `${where}: the right order is the key's accidentalList`);
        ok(step.options.length === 7, `${where}: seven note buttons`);
        ok(!!step.isNone === (key.accidentals === 0), `${where}: "none" only for C`);
        if (step.correct.length >= 2) {
          const back = step.correct.slice().reverse();
          ok(gradeStep(step, back) === false, `${where}: the right notes in the wrong order must be graded wrong`);
          ok(onlyOrderWrong(step, back) === true, `${where}: wrong order is recognised`);
          const swapped = step.correct.slice(); [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
          ok(gradeStep(step, swapped) === false && onlyOrderWrong(step, swapped), `${where}: two swapped notes are graded wrong`);
        }
        ok(onlyOrderWrong(step, step.correct.slice()) === false, `${where}: the right order is not called a wrong order`);
        ok(gradeStep(step, step.correct.slice(0, -1)) === (step.correct.length === 0), `${where}: a missing note is graded wrong`);
      }
      if (step.type === "majorSelect") {
        ok(gradeStep(step, ["5", "1", "4"]) === true, `${where}: 1, 4, 5 in any order is right, as today`);
        ok(onlyOrderWrong(step, ["5", "1", "4"]) === false, `${where}: order does not matter here`);
      }
      if (step.type === "chord") {
        const c = key.chords.find((x) => x.num === step.chordNum);
        ok(step.correct === `${c.name} ${c.quality}`, `${where}: chord`);
      }
      for (const right of [true, false]) {
        clean(feedbackLine(step, null, right), where);
        const info = reinforcement(step, key, right);
        clean(info.title, where);
        (info.sentence || []).forEach((p) => clean(p.text, where));
        if (info.kind === "which") ok(arraysEqual(info.list, key.accidentalList), `${where}: the answer is shown in order`);
      }
    });
  }
  const near = neighbours(key.name);
  ok(CIRCLE_ORDER.includes(near.four) && CIRCLE_ORDER.includes(near.five), `${key.name}: neighbours`);
  for (const pct of [0, 55, 60, 79, 80, 99, 100]) clean(practiceMessage(pct), "practice message");
  const res = practiceResults([true, false, true], 11, key.name);
  ok(res.score === "18%" && res.buttons.length === 3, `${key.name}: results`);
  [res.keyLine, res.countLine, res.message, ...res.buttons.map((b) => b.label)].forEach((t) => clean(t, "results"));
}

/* the key weighting */
for (let i = 0; i < 4000; i++) {
  const ex = KEYS[i % 15].name;
  const k = pickWeightedKey(ex);
  ok(k && KEYS.includes(k) && k.name !== ex, "pickWeightedKey gives a real key, never the one just played");
}

/* Notas em Português */
ok(PT_MODES.length === 2 && PT_MODES.map((m) => m.id).join() === "en-pt,pt-en", "two directions");
for (const mode of PT_MODES) {
  clean(mode.label, "mode"); clean(mode.sub, "mode");
  for (let r = 0; r < ROUNDS * 5; r++) {
    const steps = buildPortugueseRound(mode.id);
    ok(steps.length === 7, `${mode.id}: 7 questions`);
    const side = mode.id === "en-pt" ? "pt" : "en";
    ok(steps.map((s) => s.correct).sort().join() === NOTE_NAMES.map((n) => n[side]).sort().join(), `${mode.id}: every note is asked once`);
    steps.forEach((step, i) => {
      const where = `${mode.id} question ${i + 1}`;
      ok(step.options.includes(step.correct), `${where}: the correct answer is not among the options`);
      ok(step.options.length === 4 && new Set(step.options).size === 4, `${where}: four different options`);
      const note = NOTE_NAMES.find((n) => n[side] === step.correct);
      ok(step.question.includes(side === "pt" ? note.en : note.pt), `${where}: the question asks about the same note`);
      clean(step.question, where); step.options.forEach((o) => clean(o, where));
      clean(ptFeedback(step, true), where); clean(ptFeedback(step, false), where);
    });
  }
  for (let n = 0; n <= 7; n++) {
    const v = ptResultsView(Array.from({ length: 7 }, (_, i) => i < n), mode.id);
    ok(v.score === n + "/7" && v.pctLine === Math.round((n / 7) * 100) + "%", `${mode.id}: score ${n}`);
    [v.title, v.modeLine, v.message, ...v.buttons.map((b) => b.label)].forEach((t) => clean(t, "pt results"));
    clean(portugueseMessage(Math.round((n / 7) * 100)), "pt message");
  }
}

console.log(`\n${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
