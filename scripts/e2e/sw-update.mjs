// Updating an installed app, in a real browser.
//   OLD_DIST: a build of the version that is live today (its service worker shows the saved page first)
//   NEW_DIST: this build
// 1. Old to new: the new service worker takes over by itself, once, without reloading the open page.
//    The next launch shows the new version.
// 2. New to newer: a "New version ready" card shows. Nothing changes until Update is pressed.
// 3. Films still play under the service worker, byte ranges are answered by the network, and no film is saved.
// Run: OLD_DIST=... NEW_DIST=... node scripts/e2e/sw-update.mjs
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { tally } from "./lib.mjs";
import { serve } from "./serve.mjs";

// This test runs in the real Google Chrome, driven by puppeteer-core (already
// on this computer, nothing is added to the project). The Playwright browser
// used by the other tests reinstalls a service worker on every page load once
// one has been replaced, which is not what browsers do, so it cannot judge this.
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
function findPuppeteer() {
  if (process.env.PUPPETEER_DIR) return process.env.PUPPETEER_DIR;
  const cache = join(homedir(), ".npm", "_npx");
  const found = existsSync(cache) ? readdirSync(cache).map((d) => join(cache, d, "node_modules", "puppeteer-core")).filter((p) => existsSync(join(p, "package.json"))) : [];
  if (!found.length) throw new Error("No puppeteer-core found. Set PUPPETEER_DIR.");
  return found[0];
}
const puppeteer = createRequire(import.meta.url)(findPuppeteer());
const SHOTS = process.env.SHOTS || "";

const OLD = process.env.OLD_DIST, NEW = process.env.NEW_DIST;
if (!OLD || !NEW) { console.log("Set OLD_DIST and NEW_DIST"); process.exit(2); }
const { ok, done } = tally();

// A later build: the same app with one visible mark, and so a new service worker.
const NEWER = join(tmpdir(), "harmony-newer-dist");
rmSync(NEWER, { recursive: true, force: true });
cpSync(NEW, NEWER, { recursive: true });
writeFileSync(join(NEWER, "index.html"), readFileSync(join(NEWER, "index.html"), "utf8").replace("</head>", '<meta name="test-build" content="newer"></head>'));
const swText = readFileSync(join(NEWER, "sw.js"), "utf8");
const newName = swText.match(/'(harmony-[0-9a-f]+)'/)[1];
writeFileSync(join(NEWER, "sw.js"), swText.replace(newName, newName + "b"));

const site = await serve(OLD, 4183);
// Nothing in this test may reach a real service: those names lead nowhere.
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1194, height: 834 }, args: [
  "--autoplay-policy=no-user-gesture-required",
  "--host-resolver-rules=MAP *.workers.dev 127.0.0.1:9, MAP fonts.googleapis.com 127.0.0.1:9, MAP fonts.gstatic.com 127.0.0.1:9",
] });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const count = (sel) => page.$$eval(sel, (els) => els.length);
const caches = () => page.evaluate(() => caches.keys());
const controlled = () => page.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 30000 });
const mark = () => page.evaluate(() => { window.__mark = true; });
const marked = () => page.evaluate(() => window.__mark === true);
// Ask again every quarter second until the answer is true, or give up.
const until = async (fn, ms = 40000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return true; await wait(250); }
  return false;
};
const requestsSince = async (fn) => { site.state.log.length = 0; await fn(); await wait(4000); return site.state.log.length; };

/* 1. the old version, installed */
await page.goto(site.url);
await controlled();
ok(await page.title() === "Circle of Fifths", "start: the old version is showing (" + await page.title() + ")");
ok((await caches()).every((k) => k.startsWith("songbook-")), "start: the old service worker is in charge: " + (await caches()).join());

/* the new version is published */
site.state.root = NEW;
await page.reload();
ok(await page.title() === "Circle of Fifths", "first launch after publishing: the old service worker still shows its saved page (it always did)");
await mark();
await until(async () => { const k = await caches(); return k.length > 0 && k.every((x) => x.startsWith("harmony-")); });
ok((await caches()).length === 1 && (await caches())[0] === newName, "the new service worker took over and cleared the old saved files: " + (await caches()).join());
await wait(1500);
ok(await marked() && await page.title() === "Circle of Fifths", "the open page was NOT reloaded by that");
await page.reload();
ok(await page.title() === "Harmony and Theory", "next launch: the new version shows");
await page.waitForSelector(".hy-panel", { timeout: 10000 });
ok(await count(".hy-who, .hy-status, .hy-err") > 0, "next launch: the new sign in screen shows");
ok(await count('[data-hy="update"]') === 0, "no update card when there is nothing newer");
const again = await requestsSince(() => page.reload());
ok(again <= 3, "a later launch does not install the service worker again (" + again + " requests to the server)");

/* 3. films under the new service worker */
await page.evaluate(() => { localStorage.setItem("mp_session", JSON.stringify({ name: "__teacher__", at: 1 })); });
await page.reload();
await controlled();
await page.waitForFunction(() => { const v = document.querySelector(".imo-video"); return v && v.currentTime > 0.6; }, { timeout: 20000 });
ok(true, "the first film plays while the service worker is in charge");
const range = await page.evaluate(async () => {
  const r = await fetch("immersive/arrival.mp4", { headers: { Range: "bytes=100-299" } });
  return { status: r.status, range: r.headers.get("content-range"), bytes: (await r.arrayBuffer()).byteLength };
});
ok(range.status === 206 && /^bytes 100-299\/\d+$/.test(range.range) && range.bytes === 200, "a byte range request gets exactly its bytes from the network: " + JSON.stringify(range));
const saved = await page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); return (await c.keys()).map((r) => new URL(r.url).pathname); });
ok(!saved.some((p) => /\.mp4$/.test(p)), "no film is saved by the service worker");
ok(saved.some((p) => /SongbookSheet.*\.js$/.test(p)) && saved.some((p) => p.endsWith("/index.html")), "the Songbook code and the page are saved for offline use (" + saved.length + " files)");
const ranged = site.state.log.filter((l) => /\.mp4 \[bytes=/.test(l)).length;
ok(ranged > 0, "the film's own byte range requests reached the server (" + ranged + ")");

/* 2. new to newer */
site.state.root = NEWER;
await page.reload();
ok(await count('meta[name="test-build"]') === 1, "the page itself comes from the network first: the newer page shows at once");
await mark();
await page.waitForSelector('[data-hy="update"]', { timeout: 30000 });
ok((await page.$eval('[data-hy="update"]', (el) => el.innerText)).replace(/\s+/g, " ") === "New version ready Update", "the card says New version ready, with an Update button");
if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await wait(400); await page.screenshot({ path: join(SHOTS, "update-card-ipad.png") }); }
const card = await page.$eval('[data-hy="update"]', (el) => { const r = el.getBoundingClientRect(), b = el.querySelector("button").getBoundingClientRect(); const s = getComputedStyle(el); return { inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, btn: b.height, blur: s.backdropFilter || s.webkitBackdropFilter }; });
ok(card.inside && card.btn >= 44 && /blur/.test(card.blur), "the card is on screen, glass, and its button is at least 44 high: " + JSON.stringify(card));
await wait(4000);
ok(await marked(), "4 seconds later the page has not reloaded by itself");
ok((await caches()).includes(newName), "and the version in charge is still the one before");
await page.click('[data-hy="update"] button');
await page.waitForFunction(() => window.__mark !== true, { timeout: 30000 });
await until(async () => { const k = await caches(); return k.length === 1 && k[0] === newName + "b"; });
ok((await caches())[0] === newName + "b", "after Update: the newer version is in charge: " + (await caches()).join());
await page.waitForSelector(".imo-root", { timeout: 10000 });
ok(await count('[data-hy="update"]') === 0, "after Update: the card is gone");
ok(await count(".imo-root") === 1, "after Update: the app is running (still signed in)");

/* offline, with the newer version */
await page.setOfflineMode(true);
await page.reload();
await page.waitForSelector('.imo-root[data-view="menu"]', { timeout: 10000 });
ok(await count('meta[name="test-build"]') === 1, "offline: the saved page is used, and the menu shows");
await page.setOfflineMode(false);
ok(errors.length === 0, "no page errors: " + errors.join(" | "));

await browser.close();
site.server.close();
rmSync(NEWER, { recursive: true, force: true });
process.exit(done("service worker update") ? 1 : 0);
