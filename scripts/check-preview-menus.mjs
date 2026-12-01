// Checks that each "Preview as" view shows exactly the menu that role has
// today in src/App.jsx: same items, same order, same instrument rules.
// Run: node scripts/check-preview-menus.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { ROLES, TEACHER_GROUPS, studentMenu, teacherMenu } from "../src/immersive/menuItems.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const app = readFileSync(join(ROOT, "src", "App.jsx"), "utf8");
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log("FAIL:", msg); } };

// Every menu button on a home screen, in the order it is written, with the
// instrument rule in front of it (if any).
function buttons(src) {
  const out = [];
  const re = /(?:\{studentInstrument(===|!==)"(\w+)"&&)?<button className="(?:tile|song-hero)" onClick=\{[^\n]*?\}>(?:<Icon name="\w+"\/>)(?:<span className="song-name">)?([^<]+)</g;
  for (const m of src.matchAll(re)) out.push({ op: m[1] || null, instrument: m[2] || null, label: m[3] });
  return out;
}
const a = app.indexOf('if (screen==="teacherHome")');
const b = app.indexOf('if (screen==="settings")');
const c = app.lastIndexOf("// STUDENT HOME");
ok(a > 0 && b > a && c > b, "found the two home screens in App.jsx");
const teacherSrc = app.slice(a, b);
const studentSrc = app.slice(c);

const teacherToday = buttons(teacherSrc).map((x) => x.label);
ok(teacherToday.length === 14, "the teacher home has 14 buttons today, found " + teacherToday.length);
ok(teacherMenu().map((i) => i.label).join("|") === teacherToday.join("|"),
  "teacher menu differs.\n  today:   " + teacherToday.join(", ") + "\n  preview: " + teacherMenu().map((i) => i.label).join(", "));
const headings = [...teacherSrc.matchAll(/<section className="grp"><h2>([^<]+)<\/h2>/g)].map((m) => m[1]);
ok(TEACHER_GROUPS.map((g) => g.title).join("|") === headings.join("|"), "teacher group names differ: " + headings.join(", "));

const studentAll = buttons(studentSrc);
for (const instrument of ["keys", "guitar", "bass"]) {
  const today = studentAll
    .filter((x) => !x.op || (x.op === "===" ? instrument === x.instrument : instrument !== x.instrument))
    .map((x) => x.label);
  const preview = studentMenu(instrument).map((i) => i.label);
  ok(preview.join("|") === today.join("|"), `${instrument} student menu differs.\n  today:   ${today.join(", ")}\n  preview: ${preview.join(", ")}`);
  console.log(instrument.padEnd(7), today.join(", "));
}
console.log("teacher", teacherToday.join(", "));
ok(ROLES.map((r) => r.label).join("|") === "Keys student|Guitar student|Bass student|Teacher", "the four views, Keys student first");
ok(new Set(teacherMenu().map((i) => i.id)).size === 14, "teacher items are all different");

console.log(`\n${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
