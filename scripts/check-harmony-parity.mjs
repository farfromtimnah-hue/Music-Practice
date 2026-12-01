// Checks the real app (src/harmony/) against the app that is live today
// (src/App.jsx as it is in git, at HEAD), so nothing drifts or disappears.
// Run: node scripts/check-harmony-parity.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import * as S from "../src/harmony/session.js";
import { TEACHER_ID } from "../src/harmony/flow.js";
import { TEACHER_GROUPS, studentMenu, teacherMenu } from "../src/immersive/menuItems.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const live = execFileSync("git", ["show", "HEAD:src/App.jsx"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 });
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log("FAIL:", msg); } };
const same = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + (JSON.stringify(a) === JSON.stringify(b) ? "" : `\n   live ${JSON.stringify(a).slice(0, 300)}\n   now  ${JSON.stringify(b).slice(0, 300)}`));
const between = (a, b) => { const i = live.indexOf(a); const j = live.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in live App.jsx: " + a); return live.slice(i, j + b.length); };

/* 1. the same data, taken from the live file and run */
const box = { localStorage: null, window: { location: { hash: "" } }, Date, JSON };
vm.createContext(box);
vm.runInContext([
  between("const SERVICES_BY_NAME = {", "};"),
  "const servicesFor = (name) => SERVICES_BY_NAME[name] || [];",
  between('const SESSION_KEY = "mp_session";', "const clearSession").replace(/const clearSession$/, ""),
  between("const ROUTES = {", 'const HASH_FOR = { songbook: "#songbook" };'),
  between("const inviteFromHash = () => {", "};"),
  between("const routeFromHash = () => {", "};"),
  between("const LEARNING_STYLE_QUIZ = [", "];"),
  between("function logActivity(name, activity) {", "} catch(e){}\n}"),
  "this.L = { SERVICES_BY_NAME, servicesFor, SESSION_KEY, TEACHER_ID, readSession, writeSession, ROUTES, HASH_FOR, inviteFromHash, routeFromHash, LEARNING_STYLE_QUIZ, logActivity };",
].join("\n"), box);
const L = box.L;

same(L.SERVICES_BY_NAME, S.SERVICES_BY_NAME, "SERVICES_BY_NAME is today's");
for (const n of [...Object.keys(L.SERVICES_BY_NAME), "Nobody", ""]) same(L.servicesFor(n), S.servicesFor(n), `servicesFor("${n}")`);
ok(L.SESSION_KEY === S.SESSION_KEY && S.SESSION_KEY === "mp_session", "the session is kept under mp_session");
ok(L.TEACHER_ID === TEACHER_ID, "the teacher's session name is the same");
same(L.ROUTES, S.ROUTES, "the addresses that open a screen are today's");
same(L.HASH_FOR, S.HASH_FOR, "the address written for the Songbook is today's");
same(L.LEARNING_STYLE_QUIZ, S.LEARNING_STYLE_QUIZ, "the learning style quiz is today's, word for word");

/* 2. the same behaviour, with a pretend storage */
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
const SESSIONS = [null, "{bad", "{}", '{"name":""}', '{"name":"Lara"}', '{"name":"Lara","instrument":"keys","at":5}', '{"name":"__teacher__","at":5}', '{"name":"__teacher__"}', '{"name":5,"instrument":"keys"}', '"x"', "[]"];
for (const raw of SESSIONS) {
  const a = store(), b = store();
  if (raw !== null) { a.setItem("mp_session", raw); b.setItem("mp_session", raw); }
  box.localStorage = a; globalThis.localStorage = b;
  same(L.readSession(), S.readSession(), `readSession for ${raw}`);
}
{
  const a = store(), b = store();
  box.localStorage = a; globalThis.localStorage = b;
  L.writeSession("Lara", "keys"); S.writeSession("Lara", "keys");
  const x = JSON.parse(a.getItem("mp_session")), y = JSON.parse(b.getItem("mp_session"));
  same(Object.keys(x), Object.keys(y), "writeSession saves the same fields");
  ok(x.name === y.name && x.instrument === y.instrument && typeof y.at === "number", "with the same name and instrument");
  L.logActivity("Lara", { type: "round_complete", key: "Eb", correct: 9, total: 11 });
  S.logActivity("Lara", { type: "round_complete", key: "Eb", correct: 9, total: 11 });
  const p = JSON.parse(a.getItem("c5Log")), q = JSON.parse(b.getItem("c5Log"));
  ok(b.m.has("c5Log") && [...b.m.keys()].sort().join() === "c5Log,mp_session", "the log is written under c5Log and nothing else is added");
  same(Object.keys(p[0]), Object.keys(q[0]), "a log line has the same fields in the same order");
  same({ ...p[0], timestamp: 0 }, { ...q[0], timestamp: 0 }, "and the same values");
  ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(q[0].timestamp), "the time is written the same way");
  S.logActivity("Lara", { type: "login" });
  ok(JSON.parse(b.getItem("c5Log")).length === 2, "a second line is added to the same list");
  S.writeStyle("Lara", "visual");
  ok(b.getItem("style_Lara") === "visual" && S.readStyle("Lara") === "visual" && S.readStyle("Other") === null, "the learning style is kept under style_<name>");
}
for (const h of ["", "#songbook", "#songbook/set", "#songbook/x", "#/invite/" + "a".repeat(32), "#/invite/" + "A".repeat(32), "#/invite/" + "a".repeat(31), "#tuner", "#/invite/" + "a".repeat(32) + "x"]) {
  box.window.location.hash = h; globalThis.window = { location: { hash: h } };
  same([L.routeFromHash(), L.inviteFromHash()], [S.routeFromHash(), S.inviteFromHash()], `the address "${h.slice(0, 20)}" means the same`);
}
delete globalThis.window; delete globalThis.localStorage;
for (const answers of [["visual", "visual", "auditory", "kinesthetic"], ["auditory", "auditory", "auditory", "auditory"], ["visual", "kinesthetic", "auditory", "kinesthetic"], ["visual", "auditory", "visual", "auditory"], ["kinesthetic", "auditory", "kinesthetic", "auditory"]]) {
  const tally = { visual: 0, kinesthetic: 0, auditory: 0 }; answers.forEach((x) => tally[x]++);
  ok(Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0] === S.quizWinner(answers), "the quiz picks the same style for " + answers.join());
}

/* 3. every log line the live app writes is still written */
const src = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? src(join(dir, d.name)) : /\.(jsx?|mjs)$/.test(d.name) ? [join(dir, d.name)] : []));
const nowText = [...src("src/harmony"), ...src("src/immersive")].filter((f) => !/immersive\/main\.jsx$|previewGuard|RoleSwitch/.test(f)).map(read).join("\n");
const liveTypes = [...new Set([...live.matchAll(/logActivity\([^)]*?\{\s*type:\s*"(\w+)"/g)].map((m) => m[1]))].sort();
ok(liveTypes.length === 13, "the live app writes 13 kinds of log line from App.jsx, found " + liveTypes.length + ": " + liveTypes.join());
for (const t of liveTypes) ok(new RegExp(`type:\\s*"${t}"`).test(nowText), `the log line "${t}" is still written`);
const moduleTypes = [...new Set(["src/circlefill/CircleFill.jsx", "src/circlefill/CircleGames.jsx"].flatMap((f) => [...read(f).matchAll(/type:\s*(?:hand\s*\?\s*)?"(\w+)"(?:\s*:\s*"(\w+)")?/g)].flatMap((m) => [m[1], m[2]].filter(Boolean))))].sort();
for (const t of moduleTypes) ok(new RegExp(`type:\\s*"${t}"`).test(nowText), `the circle log line "${t}" is still written`);
ok(/logActivity\(teacher \? "" : person\.name, a\)/.test(read("src/harmony/HarmonyApp.jsx")), "Notas is logged under the student name only, as the live app does");

/* 4. the menus are the live home screens: same items, same order, same instrument rules */
const strip = (s) => s.replace(/^[^A-Za-z]+/, "").trim();
const buttons = (text) => text.split("\n").map((line) => {
  const m = line.match(/^(?:\{studentInstrument(===|!==)"(\w+)"&&)?<button className="(?:primary-btn songbook-btn|ghost-btn|teacher-btn)"/);
  const end = line.lastIndexOf("</button>");
  if (!m || end < 0) return null;
  return { op: m[1], inst: m[2], label: strip(line.slice(line.lastIndexOf("}>", end) + 2, end)) };
}).filter(Boolean);
// The live homes list Notas before the instrument tools; the approved preview moved it after them.
const order = (list, before) => { const rest = list.filter((l) => l !== "Notas em Português"); const at = before ? rest.indexOf(before) : rest.length; rest.splice(at, 0, "Notas em Português"); return rest; };
const tHome = live.slice(live.indexOf('if (screen==="teacherHome")'), live.indexOf('if (screen==="settings")'));
const sHome = live.slice(live.lastIndexOf("// STUDENT HOME"));
const teacherLive = buttons(tHome).map((b) => b.label).filter((l) => !/^Unlock|^Exit$/.test(l));
ok(teacherLive.length === 14, "the live teacher home has 14 menu buttons, found " + teacherLive.length);
same(order(teacherLive, "Cut Capo Studio"), teacherMenu().map((i) => i.label), "the teacher's menu holds the live teacher home's items");
ok(TEACHER_GROUPS.length === 3, "the teacher's menu is in three groups");
for (const inst of ["keys", "guitar", "bass"]) {
  const liveMenu = buttons(sHome).filter((b) => !b.op || (b.op === "===" ? b.inst === inst : b.inst !== inst)).map((b) => b.label).filter((l) => l !== "Change Learning Style" && l !== "Sign out");
  same(order(liveMenu), studentMenu(inst).map((i) => i.label), `the ${inst} student's menu holds the live home's items`);
}
ok(buttons(sHome).some((b) => b.label === "Change Learning Style") && buttons(sHome).some((b) => b.label === "Sign out"), "the live student home has Change Learning Style and Sign out (now the menu corners)");

/* 5. every sign in message of the live app is on the new sign in screen */
const entry = read("src/harmony/Entry.jsx") + read("src/harmony/HarmonyApp.jsx");
const MESSAGES = [
  ["isn't set up on this iPad yet. Ask your teacher.", null], ["Sign in with Face ID / Touch ID", null], ["Checking…", null], ["Loading…", null],
  ["Try again", null], ['"Sign-in failed"', null], ["Loading the student list — try again in a moment.", "Loading the student list. Try again in a moment."],
  ["Teacher — Face ID / Touch ID", "Teacher: Face ID / Touch ID"],
];
for (const [liveText, nowWords] of MESSAGES) {
  ok(live.includes(liveText), `the live app says: ${liveText}`);
  ok(entry.includes(nowWords || liveText), `the new sign in says: ${nowWords || liveText}`);
}

/* 6. what the production app is built from */
const seen = new Set();
const walk = (file) => {
  if (seen.has(file) || !existsSync(file)) return;
  seen.add(file);
  if (!/\.(jsx?|mjs)$/.test(file)) return;
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["'](\.[^"']+)["']/g)) {
    if (m[1].includes("/dev/")) continue; // only loaded by the dev server (see src/main.jsx)
    const base = resolve(dirname(file), m[1]);
    walk([base, base + ".js", base + ".jsx"].find((p) => existsSync(p) && !p.endsWith("/")) || base);
  }
};
walk(join(ROOT, "src/main.jsx"));
const used = [...seen].map((f) => f.slice(ROOT.length + 1));
ok(used.includes("src/harmony/HarmonyApp.jsx") && used.includes("src/immersive/Opening.jsx") && used.includes("src/songbook/Songbook.jsx"), "the production app is the new shell, with the Songbook: " + used.length + " files");
for (const bad of ["src/immersive/previewGuard.js", "src/immersive/RoleSwitch.jsx", "src/immersive/main.jsx", "src/App.jsx", "src/theme/theme.js", "src/theme/Icon.jsx", "src/immersive/keysSample.js"]) ok(!used.includes(bad), `not in the production app: ${bad}`);
ok(!used.some((f) => f.startsWith("src/theme/photos")), "no sample photo is in the production app");
const main = read("src/main.jsx");
ok(/if \(import\.meta\.env\.DEV\) \{\s*const \{ installDevStub \} = await import\('\.\/dev\/stubApi\.js'\)/.test(main) && (main.match(/dev\//g) || []).length === 1, "the pretend sign in service is loaded only by the dev server");
ok(!used.some((f) => f.startsWith("src/dev/")), "and is not part of the production app");

/* 7. the words on the new screens */
const visible = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");
for (const f of [...src("src/harmony"), ...src("src/auth"), "src/immersive/Opening.jsx", "src/songbook/registerSw.js", "src/sw/swSource.js"]) {
  const t = visible(read(f));
  ok(!/[\u2014\u2013]/.test(t), `no long dash in the code or words of ${f}`);
  ok(!/(^|[^.\w])(alert|confirm|prompt)\(/.test(t), `no browser pop up in ${f}`);
  ok(!/innerHTML|dangerouslySetInnerHTML/.test(t), `no raw HTML is written in ${f}`);
  ok(!/Circle of Fifths|Preview as|harmonyPreview/.test(t), `no old name or preview word in ${f}`);
}
ok(read("src/auth/StudentsAdmin.jsx").includes("to set up sign-in for Harmony and Theory:"), "the invite text message says Harmony and Theory");

console.log(`\n${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
