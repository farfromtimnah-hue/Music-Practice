// Checks the Fill in the Circle order game rules for all fifteen steps.
// Run: node scripts/check-circle-order.mjs
import { FILL_ORDER, LETTERS, stateAt, scaleButtons, isCorrect, keyPosition } from "../src/immersive/circleOrder.js";

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log("FAIL:", msg); } };

// Independent major scale speller: whole and half steps, one letter per degree.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (n) => (PC[n[0]] + (n[1] === "#" ? 1 : n[1] === "b" ? -1 : 0) + 12) % 12;
function majorScale(tonic) {
  const out = [];
  let li = LETTERS.indexOf(tonic[0]);
  let pc = pcOf(tonic);
  for (const step of [0, 2, 2, 1, 2, 2, 2]) {
    if (out.length) li = (li + 1) % 7;
    pc = (pc + step) % 12;
    const letter = LETTERS[li];
    let d = (pc - PC[letter] + 12) % 12;
    if (d > 6) d -= 12;
    ok(Math.abs(d) <= 1, `${tonic}: ${letter} needs a double sign`);
    out.push(letter + (d === 1 ? "#" : d === -1 ? "b" : ""));
  }
  return out;
}
const byLetter = (scale) => LETTERS.map((l) => scale.find((n) => n[0] === l));

const EXPECT_ORDER = ["C", "G", "D", "A", "E", "B", "F#", "C#", "F", "Bb", "Eb", "Ab", "Db", "Gb", "Cb"];
ok(FILL_ORDER.length === 15 && FILL_ORDER.join() === EXPECT_ORDER.join(), "fill order is the fifteen keys in order");

console.log("step  fill  buttons (major scale of)            center");
for (let step = 0; step < 15; step++) {
  const s = stateAt(step);
  const target = EXPECT_ORDER[step];
  // What the buttons follow: nothing placed -> C, flats begin -> C, else the last key placed.
  const ref = step === 0 || step === 8 ? "C" : EXPECT_ORDER[step - 1];
  const want = byLetter(majorScale(ref));
  const marks = want.filter((n) => n.length > 1);
  const kind = marks.length === 0 ? "none" : marks[0][1] === "#" ? "sharp" : "flat";
  const label = kind === "none" ? "no sharps or flats" : `${marks.length} ${kind}${marks.length === 1 ? "" : "s"}`;

  ok(s.target === target, `step ${step}: target ${s.target}, expected ${target}`);
  ok(s.buttons.length === 7, `step ${step}: seven buttons`);
  ok(s.buttons.map((n) => n[0]).join("") === "CDEFGAB", `step ${step}: one button per letter, in order C D E F G A B`);
  ok(s.buttons.join() === want.join(), `step ${step}: buttons ${s.buttons.join(" ")} should be ${ref} major ${want.join(" ")}`);
  ok(s.buttons.filter((n) => n === target).length === 1, `step ${step}: ${target} is on exactly one button`);
  ok(isCorrect(step, target), `step ${step}: ${target} is accepted`);
  ok(s.buttons.filter((n) => isCorrect(step, n)).length === 1, `step ${step}: only one button is accepted`);
  ok(s.filled.join() === EXPECT_ORDER.slice(0, step).join(), `step ${step}: filled spaces`);
  if (step === 0) {
    ok(s.centerKey === null && s.centerLabel === "", "step 0: center is empty");
  } else {
    ok(s.centerKey === ref, `step ${step}: center key ${s.centerKey}, expected ${ref}`);
    ok(s.centerLabel === label, `step ${step}: center says "${s.centerLabel}", expected "${label}"`);
  }
  // each move is a fifth up on the sharp side, a fifth down on the flat side
  if (step >= 1 && step <= 7) ok((pcOf(target) - pcOf(EXPECT_ORDER[step - 1]) + 12) % 12 === 7, `step ${step}: a fifth up`);
  if (step >= 9) ok((pcOf(target) - pcOf(EXPECT_ORDER[step - 1]) + 12) % 12 === 5, `step ${step}: a fifth down`);
  console.log(`${String(step + 1).padStart(3)}   ${target.padEnd(4)}  ${s.buttons.map((n) => n.padEnd(2)).join(" ")}  (${ref.padEnd(2)})   ${step === 0 ? "(empty)" : s.centerKey + ", " + s.centerLabel}`);
}

// Spellings named in the brief.
ok(scaleButtons("G").join(" ") === "C D E F# G A B", "after G the F button reads F#");
ok(scaleButtons("D").join(" ") === "C# D E F# G A B", "after D: F# and C#");
ok(scaleButtons("B").join(" ") === "C# D# E F# G# A# B", "after B");
ok(scaleButtons("F#").join(" ") === "C# D# E# F# G# A# B", "after F#, E is E#");
ok(scaleButtons("C#").join(" ") === "C# D# E# F# G# A# B#", "C# major has B#");
ok(scaleButtons("F").join(" ") === "C D E F G A Bb", "after F the B button reads Bb");
ok(scaleButtons("Cb").join(" ") === "Cb Db Eb Fb Gb Ab Bb", "Cb major has seven flats");
ok(scaleButtons(null).join(" ") === "C D E F G A B", "before anything is placed: plain C major");

const end = stateAt(15);
ok(end.done && end.target === null && end.centerLabel === "Circle complete" && end.filled.length === 15, "finish state");

// Letters never collide: every pair of spaces is further apart than the two letters are wide.
for (let i = 0; i < 15; i++) for (let j = i + 1; j < 15; j++) {
  const a = keyPosition(FILL_ORDER[i]), b = keyPosition(FILL_ORDER[j]);
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  ok(d >= 80, `${FILL_ORDER[i]} and ${FILL_ORDER[j]} are only ${d.toFixed(0)} apart`);
}

console.log(`\n${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
