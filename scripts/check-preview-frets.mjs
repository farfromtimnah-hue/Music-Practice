// Checks the preview's Chord Diagrams and Bass Fretboard against today's app.
// Run: node scripts/check-preview-frets.mjs
import { readFileSync } from "node:fs";
import { APP_PATH, OUT_PATH, build } from "./extract-preview-frets.mjs";
import {
  GUITAR_CHORDS, BASS_STRINGS, BASS_NOTE_POOL, arraysEqual, buildBassStringRound, buildBassFindRound, buildBassNameRound,
} from "../src/immersive/fretData.js";

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; if (fails <= 30) console.log("FAIL:", msg); } };
const app = readFileSync(APP_PATH, "utf8");
const read = (f) => readFileSync(new URL("../src/immersive/sheets/" + f, import.meta.url), "utf8");

ok(build(app) === readFileSync(OUT_PATH, "utf8"), "fretData.js is out of date. Run: node scripts/extract-preview-frets.mjs");

// wording the two sheets show, as it is written in App.jsx (dashes become a colon, comma or period on screen)
const TODAY = [
  "Tap where your fingers go", "Check Answer", "Show Me", "Skip", "Nailed it!", "Here it is — practice this one:",
  "Not quite — here's the chord:", "Play Again", "Not yet learned — keep practicing", "Skipped", "Chord Diagrams",
  "Bass Fretboard", "Pick a way to practice your bass.", "String Names", "Name each string — E · A · D · G", "Find the Note",
  "Tap the right fret on the right string", "Name That Note", "What note is this fret?", "Study",
  "See the whole neck with every note name", "Every note — low E on top, high G on bottom",
  "Study the neck, then go quiz yourself.", "Back to Modes", "Switch Mode", "Yes!", "Not quite — it's ",
  "Perfect! You know the whole neck.", "Really strong — it's clicking.", "Good effort — run it again to lock it in.",
  "Keep at it — every rep builds the memory.",
];
const sheets = read("ChordsSheet.jsx") + read("BassSheet.jsx");
const shown = (t) => [t, t.replace(/ — /g, ": "), t.replace(/ — /g, ", "), t.replace(/ — (\w)/g, (m, c) => ". " + c.toUpperCase())];
for (const t of TODAY) {
  ok(app.includes(t), `not in App.jsx: "${t}"`);
  ok(shown(t).some((v) => sheets.includes(v.trim())), `the preview does not show: "${t}"`);
}
ok(!/[—–]/.test(sheets.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), "a dash is in the sheets' visible text");

ok(GUITAR_CHORDS.length === 25, "25 chords");
for (const c of GUITAR_CHORDS) {
  ok(c.frets.length === 6 && c.fingers.length === 6, c.name + ": six strings");
  const expected = c.frets.map((f, s) => (f > 0 ? `${s}-${f}` : null)).filter(Boolean);
  ok(expected.length > 0 && expected.every((k) => { const f = +k.split("-")[1]; return f >= 1 && f <= 7; }), c.name + ": every finger is on the 7 fret board");
  ok(arraysEqual(expected.slice().sort(), expected.slice().reverse().sort()), c.name + ": tap order does not matter");
}
for (let r = 0; r < 2000; r++) {
  const s = buildBassStringRound();
  ok(s.length === 4 && s.map((x) => x.correct).sort().join() === "A,D,E,G", "string round asks each string once");
  s.forEach((x) => ok(x.options.includes(x.correct) && x.options.length === 4, "string options"));
  const f = buildBassFindRound();
  ok(f.length === 10, "find round has 10");
  f.forEach((x) => {
    ok(BASS_STRINGS[x.stringIdx].notes[x.fret] === x.note, "find: the note is at that fret");
    ok(BASS_STRINGS[x.stringIdx].notes.filter((n) => n === x.note).length === 1, "find: only one right fret on that string");
    ok(x.question === `Tap the note ${x.note} on the ${BASS_STRINGS[x.stringIdx].name} string`, "find wording");
  });
  const n = buildBassNameRound();
  ok(n.length === 10, "name round has 10");
  n.forEach((x) => {
    ok(x.correct === BASS_STRINGS[x.stringIdx].notes[x.fret], "name: correct note");
    ok(x.options.includes(x.correct) && new Set(x.options).size === 4 && x.options.every((o) => BASS_NOTE_POOL.includes(o)), "name: four different options with the answer");
  });
}
console.log(`\n${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
