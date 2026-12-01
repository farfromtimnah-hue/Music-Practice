// Checks a finished production build (default: dist).
// Run: npx vite build && node scripts/check-dist.mjs [folder] [base]
//  1. Every file the service worker saves on install really exists (one missing file stops the install).
//  2. No film is in that list.
//  3. Nothing from the preview, the dev stub or the sample photos is in the build.
//  4. The name, the icons and the manifest are the new ones, with relative addresses.
//  5. No browser pop up is called.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] || "dist";
const base = process.argv[3] || "/Music-Practice/";
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log("FAIL:", msg); } };
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(dir);
const texts = files.filter((f) => /\.(js|css|html|webmanifest)$/.test(f)).map((f) => [f, readFileSync(f, "utf8")]);

const sw = readFileSync(join(dir, "sw.js"), "utf8");
const list = JSON.parse(sw.match(/const PRECACHE = (\[.*?\]);/s)[1]);
ok(list.length > 20, "the service worker lists the app's files: " + list.length);
for (const u of list) {
  ok(u.startsWith(base), "listed address starts with the base: " + u);
  const rel = u.slice(base.length) || "index.html";
  ok(existsSync(join(dir, rel)), "listed file exists: " + u);
}
ok(!list.some((u) => /\.(mp4|webm|mov)$/.test(u)), "no film is saved by the service worker");
ok(sw.includes(`const BASE = '${base}'`), "the service worker has the right base");
for (const f of files.filter((x) => /assets\/.*\.(js|css|woff2)$/.test(x))) {
  ok(list.includes(base + f.slice(dir.length + 1)), "every built file is saved for offline use: " + f);
}
for (const need of ["immersive/outside.jpg", "immersive/menu-still.jpg", "immersive/seated-all-up.png", "immersive/arrival.mp4", "immersive/to-piano.mp4", "favicon.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png"]) {
  ok(existsSync(join(dir, need)), "in the build: " + need);
}

const BANNED = ["harmonyPreview", "Preview as", "Replay opening", "Circle of Fifths", "is not connected to this preview", "pretend sign in", "installDevStub", "__harmonyDevStub", "Saving is turned off", "tuner-harness"];
for (const word of BANNED) {
  const hit = texts.filter(([, t]) => t.includes(word)).map(([f]) => f);
  ok(hit.length === 0, `"${word}" is not in the build. Found in: ${hit.join(", ")}`);
}
ok(!files.some((f) => /bass-green|bass-night|guitar\.jpg|theme\/photos/.test(f)), "no sample photo file is in the build");
ok(!texts.some(([, t]) => /bass-green|bass-night|photos\/guitar/.test(t)), "no sample photo is named in the build");
for (const pop of ["alert(", "confirm(", "prompt("]) {
  const re = new RegExp("(^|[^.\\w$])(window\\.)?" + pop.replace("(", "\\("));
  const hit = texts.filter(([f, t]) => /\.js$/.test(f) && re.test(t)).map(([f]) => f);
  ok(hit.length === 0, `no browser pop up "${pop}" is called. Found in: ${hit.join(", ")}`);
}

const html = readFileSync(join(dir, "index.html"), "utf8");
ok(/<title>Harmony and Theory<\/title>/.test(html), "the page title is Harmony and Theory");
ok(/apple-mobile-web-app-title" content="Harmony"/.test(html), "the home screen name is Harmony");
ok(html.includes(`href="${base}apple-touch-icon.png?v=2"`) && html.includes(`href="${base}favicon.png?v=2"`) && html.includes(`href="${base}manifest.webmanifest?v=2"`), "the icon and manifest links carry ?v=2");
const man = JSON.parse(readFileSync(join(dir, "manifest.webmanifest"), "utf8"));
ok(man.name === "Harmony and Theory" && man.short_name === "Harmony", "the manifest has the new names");
ok(man.start_url === "./" && man.scope === "./", "the manifest start and scope are relative, and the start has no #songbook");
ok(man.icons.length === 3 && man.icons.every((i) => !/^\/|:\/\//.test(i.src) && /\?v=2$/.test(i.src) && existsSync(join(dir, i.src.split("?")[0]))), "the manifest icons are relative, carry ?v=2 and exist");

console.log(`\n${dir} (${base}): ${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
