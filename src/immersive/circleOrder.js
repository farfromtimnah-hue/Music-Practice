// Fill in the Circle, order game. Plain rules and geometry, no React.
// Checked by scripts/check-circle-order.mjs.

export const SHARP_KEYS = ["C", "G", "D", "A", "E", "B", "F#", "C#"];
export const FLAT_KEYS = ["F", "Bb", "Eb", "Ab", "Db", "Gb", "Cb"];
export const FILL_ORDER = [...SHARP_KEYS, ...FLAT_KEYS];
export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"]; // order sharps are added
const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];  // order flats are added

// How many sharps or flats a key has.
export function signature(key) {
  const s = SHARP_KEYS.indexOf(key);
  if (s >= 0) return { count: s, kind: s === 0 ? "none" : "sharp" };
  const f = FLAT_KEYS.indexOf(key);
  if (f >= 0) return { count: f + 1, kind: "flat" };
  throw new Error("Unknown key: " + key);
}

export function countLabel(key) {
  const { count, kind } = signature(key);
  if (kind === "none") return "no sharps or flats";
  return count + " " + kind + (count === 1 ? "" : "s");
}

// The seven note buttons: one per letter in the order C D E F G A B,
// spelled as the major scale of the given key. No key means C major.
export function scaleButtons(key) {
  const { count, kind } = signature(key || "C");
  const changed = kind === "sharp" ? SHARP_ORDER.slice(0, count) : kind === "flat" ? FLAT_ORDER.slice(0, count) : [];
  const mark = kind === "sharp" ? "#" : "b";
  return LETTERS.map((l) => (changed.includes(l) ? l + mark : l));
}

// The key the buttons and the center follow before the given step is answered.
// Nothing before the first answer. C again when the flats begin.
export function referenceKey(step) {
  if (step <= 0) return null;
  if (step === SHARP_KEYS.length) return "C";
  return FILL_ORDER[Math.min(step, FILL_ORDER.length) - 1];
}

// Everything the screen shows when "step" spaces have been filled.
export function stateAt(step) {
  const done = step >= FILL_ORDER.length;
  const ref = referenceKey(step);
  return {
    step,
    done,
    filled: FILL_ORDER.slice(0, step),
    target: done ? null : FILL_ORDER[step],
    buttons: done ? [] : scaleButtons(ref),
    centerKey: done ? null : ref,
    centerLabel: done ? "Circle complete" : ref ? countLabel(ref) : "",
  };
}

export function isCorrect(step, spelling) {
  return step < FILL_ORDER.length && spelling === FILL_ORDER[step];
}

export function spokenName(note) {
  return note[0] + (note[1] === "#" ? " sharp" : note[1] === "b" ? " flat" : "");
}

/* ---------- geometry, in 1600 by 900 units over the seated picture ---------- */

export const GEO = { w: 1600, h: 900, cx: 800, cy: 328, outer: 280, inner: 176, band: 86 };

// Clock hours. The last three flat keys sit on the inner end of the spiral.
export const HOURS = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, "F#": 6, "C#": 7,
  F: 11, Bb: 10, Eb: 9, Ab: 8, Db: 7.14, Gb: 6, Cb: 4.86,
};

const smooth = (t) => t * t * (3 - 2 * t);

// Radius of the spiral's inner arm as it widens out to the full circle.
export function spiralRadius(hour) {
  const t = Math.max(0, Math.min(1, (hour - 6.5) / 2.7));
  return GEO.inner + (GEO.outer - GEO.inner) * smooth(t);
}

const polar = (hour, r) => {
  const a = ((hour * 30 - 90) * Math.PI) / 180;
  return [GEO.cx + r * Math.cos(a), GEO.cy + r * Math.sin(a)];
};

export function keyPosition(key) {
  const hour = HOURS[key];
  let r = FLAT_KEYS.indexOf(key) >= 4 ? GEO.inner : GEO.outer;
  if (key === "Db" || key === "Ab") r = spiralRadius(hour);
  const [x, y] = polar(hour, r);
  return { x, y, r, size: r >= 240 ? 60 : 52 };
}

// Centre line of the glass band: from C flat on the inner end, out and once around.
export function spiralPoints(n = 400) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const hour = 4.86 + ((19 - 4.86) * i) / n;
    pts.push(polar(hour, hour < 12 ? spiralRadius(hour) : GEO.outer));
  }
  return pts;
}
