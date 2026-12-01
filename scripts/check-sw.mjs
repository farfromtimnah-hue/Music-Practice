// Checks the service worker's rules (src/sw/swSource.js).
// Run: node scripts/check-sw.mjs
//  1. The page itself: network first.
//  2. Video and byte range requests: never touched, they go to the network.
//  3. The sign in API and the set list API: never touched, never saved.
//  4. The app's own files and the two font hosts: saved copy first.
//  5. The built file takes over from the old version once, and never reloads a page.
import { swPlan, buildSw } from "../src/sw/swSource.js";

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log("FAIL:", msg); } };
const O = "https://harmony.example";
const plan = (o) => swPlan({ method: "GET", origin: O, mode: "no-cors", destination: "", range: false, ...o });

ok(plan({ url: O + "/Music-Practice/", mode: "navigate", destination: "document" }) === "page", "opening the app: network first");
ok(plan({ url: O + "/Music-Practice/index.html", mode: "navigate", destination: "document" }) === "page", "index.html: network first");
ok(plan({ url: O + "/Music-Practice/?source=pwa#songbook", mode: "navigate", destination: "document" }) === "page", "the home screen icon: network first");

ok(plan({ url: O + "/Music-Practice/immersive/arrival.mp4", destination: "video" }) === "pass", "a film asked for by a video tag goes to the network");
ok(plan({ url: O + "/Music-Practice/immersive/to-piano.mp4", destination: "" }) === "pass", "a film goes to the network whatever asks for it");
ok(plan({ url: O + "/Music-Practice/immersive/arrival.mp4", destination: "video", range: true }) === "pass", "a byte range request for a film goes to the network");
ok(plan({ url: O + "/Music-Practice/assets/index-abc.js", range: true }) === "pass", "any byte range request goes to the network");
ok(plan({ url: O + "/Music-Practice/sound.m4a", destination: "audio" }) === "pass", "sound files go to the network");

ok(plan({ url: "https://music-practice-api.musicpractice.workers.dev/roster" }) === "pass", "the sign in API is never touched");
ok(plan({ url: "https://ltc-api.farfromtimnah.workers.dev/songbook/set?service_type_id=1" }) === "pass", "the set list API is never touched");
ok(plan({ url: O + "/Music-Practice/x", method: "POST" }) === "pass", "anything that is not a GET is never touched");
ok(plan({ url: O + "/Music-Practice/sw.js" }) === "pass", "the service worker file itself is never served from a saved copy");

ok(plan({ url: O + "/Music-Practice/assets/index-abc.js", destination: "script" }) === "cache", "the app's code: saved copy first");
ok(plan({ url: O + "/Music-Practice/immersive/seated-all-up.png", destination: "image" }) === "cache", "the seated picture: saved copy first");
ok(plan({ url: O + "/Music-Practice/icon-192.png?v=2", destination: "image" }) === "cache", "an icon with ?v=2: saved copy first");
ok(plan({ url: "https://fonts.gstatic.com/s/x.woff2", destination: "font" }) === "cache", "the font host is saved, as before");
ok(plan({ url: "https://fonts.googleapis.com/css2?family=X", destination: "style" }) === "cache", "the font stylesheet host is saved, as before");
ok(plan({ url: "https://evil.example/fonts.gstatic.com/x.woff2" }) === "pass", "another host is never touched");

for (const base of ["/Music-Practice/", "/"]) {
  const src = buildSw({ version: "abc123", base, precache: [base, base + "index.html", base + "assets/index-1.js"] });
  ok(typeof src === "string" && src.length > 500, `${base}: the file is built`);
  ok(!/[—–]/.test(src), `${base}: no long dash in the file`);
  ok(src.includes("'harmony-abc123'") , `${base}: the cache is named after the version`);
  ok(src.includes(JSON.stringify(base + "assets/index-1.js")), `${base}: the built files are listed`);
  ok(src.includes("function swPlan("), `${base}: the file carries the tested rule itself`);
  ok(!/location\.reload|clients\.navigate|\.navigate\(/.test(src), `${base}: the service worker never reloads or moves a page`);
  ok((src.match(/skipWaiting\(\)/g) || []).length === 2, `${base}: skipWaiting is called in exactly two places`);
  ok(/data\.type === 'SKIP_WAITING'/.test(src), `${base}: one is the Update button's message`);
  ok(/startsWith\('songbook-'\)/.test(src), `${base}: the other is taking over from the old version, which has no Update card`);
  let parsed = true;
  try { new Function("self", "caches", "fetch", "URL", "Response", src); } catch (e) { parsed = false; console.log(String(e)); }
  ok(parsed, `${base}: the file is valid JavaScript`);
}

console.log(`\n${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
