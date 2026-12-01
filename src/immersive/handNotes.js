// The hand game, spelled. Plain rules, no React.
// Nicole, 2026-11-30: the notes on the hand carry their sharps and flats,
// spelled for the key the child is counting from, as in Fill in the Circle.
import { scaleButtons } from "./circleOrder.js";
import { LETTERS, fingerLetters, letterOf } from "../circlefill/circleLogic.js";

// The seven buttons, A to G, spelled as the major scale of the start key.
export function handButtons(startKey) {
  const scale = scaleButtons(startKey);
  return LETTERS.map((l) => scale.find((n) => n[0] === l));
}

// What belongs on each finger, starting with the start key.
export function handFingers(startKey, side) {
  const scale = scaleButtons(startKey);
  return fingerLetters(letterOf(startKey), side).map((l) => scale.find((n) => n[0] === l));
}
