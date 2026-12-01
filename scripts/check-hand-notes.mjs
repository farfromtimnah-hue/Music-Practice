// Every hand question: the last finger is the right key, spelled in full,
// and every finger note is one of the seven buttons.
import { PATH_SHARP, PATH_FLAT } from "../src/circlefill/circleLogic.js";
import { handButtons, handFingers } from "../src/immersive/handNotes.js";
let checks = 0, failed = 0;
const ok = (c, m) => { checks++; if (!c) { failed++; console.log("FAIL", m); } };
for (const [side, path] of [["sharp", PATH_SHARP], ["flat", PATH_FLAT]]) {
  for (let i = 0; i + 1 < path.length; i++) {
    const from = path[i], to = path[i + 1];
    const b = handButtons(from), f = handFingers(from, side);
    ok(f[0] === from, `${from}: first finger is ${f[0]}`);
    ok(f[f.length - 1] === to, `${from} to ${to}: last finger is ${f[f.length - 1]}`);
    ok(b.length === 7 && new Set(b.map((n) => n[0])).size === 7, `${from}: buttons ${b}`);
    ok(f.every((n) => b.includes(n)), `${from}: finger note missing from buttons`);
    console.log(side.padEnd(6), from.padEnd(3), "fingers", f.join(" ").padEnd(18), "buttons", b.join(" "));
  }
}
console.log(`\n${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
