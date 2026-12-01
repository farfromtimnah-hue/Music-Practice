// Circle Games in the real app: every game to its end, the log lines, and the
// stickers saved under the signed in student's own name.
// Run: node scripts/e2e/circle-games.mjs
import { chromium, newPage, givePasskey, signIn, toMenu, openItem, logLines, api, APP, tally, shot } from "./lib.mjs";
import { SHARP_KEYS, FLAT_KEYS, spokenName } from "../../src/immersive/circleOrder.js";

const { ok, done } = tally();
const browser = await chromium.launch();
await api("/__reset", {});
const page = await newPage(browser, "ipad");
await givePasskey(page, "Lara");
await page.goto(APP);
await page.evaluate(() => localStorage.setItem("style_Lara", "visual"));
await signIn(page, "Lara");
await toMenu(page);

let seen = (await logLines(page)).length;
const fresh = async () => { const all = await logLines(page); const out = all.slice(seen); seen = all.length; return out.map((l) => l.student + ":" + l.type).join(","); };
const pill = (label) => page.locator(`.qz-pill[aria-label="${label}"]`);
const btn = (t) => page.locator(".qz-btn", { hasText: t });
const SO = ["F", "C", "G", "D", "A", "E", "B"], FO = ["B", "E", "A", "D", "G", "C", "F"];

// Answer a hand question with "I know it". The right answer is the next key, spelled in full.
// With no target (Rebuild: the slot is random) each of the seven notes is tried in turn.
async function know(target) {
  if (target) {
    await btn("I know it").click();
    await pill(spokenName(target)).click();
    await page.waitForSelector('[data-qz="hand-done"]');
    return;
  }
  for (let i = 0; i < 7; i++) {
    await btn("I know it").click();
    await page.locator(".qz-pill").nth(i).click();
    await page.waitForTimeout(150);
    if (await page.locator('[data-qz="hand-done"]').count()) return;
  }
  throw new Error("no note finished the hand question");
}
async function info(key, side) {
  const idx = side === "sharp" ? SHARP_KEYS.indexOf(key) : FLAT_KEYS.indexOf(key) + 1;
  const notes = (side === "sharp" ? SO : FO).slice(0, idx).map((n) => n + (side === "sharp" ? "#" : "b"));
  await page.waitForSelector('[data-qz="count"]');
  await pill(String(idx)).click();
  await btn("Next").click();
  await page.waitForSelector('[data-qz="notes"]');
  for (const n of notes) await page.locator(`.qz-pill[aria-label^="${spokenName(n)}"]`).first().click();
  await btn("Check Answer").click();
  await btn("Next").click();
  await page.waitForSelector('[data-qz="reveal"]');
  await page.locator(".qz-pill.qz-pill-long").click();
}

await openItem(page, "Circle Games");
ok(await fresh() === "Lara:circle_games_open", "opening Circle Games logs circle_games_open");
await shot(page, "games-menu-ipad");

/* fill the circle with your hand */
await pill("Fill the circle with your hand").click();
await page.waitForSelector('[data-qz="hand"]');
ok(await fresh() === "Lara:hand_fill_start", "the hand game logs hand_fill_start");
await shot(page, "games-hand-ipad");
for (let i = 1; i < SHARP_KEYS.length; i++) { await know(SHARP_KEYS[i]); await btn(i === SHARP_KEYS.length - 1 ? "Next: how many sharps" : "Next key").click(); }
for (const k of SHARP_KEYS) await info(k, "sharp");
for (let i = 0; i < FLAT_KEYS.length; i++) { await know(FLAT_KEYS[i]); await btn(i === FLAT_KEYS.length - 1 ? "Next: how many flats" : "Next key").click(); }
for (const k of FLAT_KEYS) await info(k, "flat");
await page.waitForSelector('[data-qz="results"]');
await shot(page, "games-hand-results-ipad");
ok(await page.locator(".gm-pct").innerText() === "100%", "all right answers: 100%");
const lines = await logLines(page);
const last = lines[lines.length - 1];
ok(await fresh() === "Lara:hand_fill_complete" && last.correct === 45 && last.total === 45, "hand_fill_complete with correct 45 of 45: " + JSON.stringify(last));
await pill("Try Again").click();
ok(await fresh() === "Lara:hand_fill_start", "Try Again logs hand_fill_start");
await page.locator(".cg-exit").click();
await page.waitForSelector('[data-qz="games-menu"]');

/* stickers: under the student's own name, never the preview's */
const stickers = await page.evaluate(() => Object.keys(localStorage).filter((k) => /sticker/i.test(k)).map((k) => k + "=" + Object.keys(JSON.parse(localStorage.getItem(k))).length));
ok(stickers.join() === "circleStickers_Lara=15", "the 15 stickers are saved under circleStickers_Lara, got " + stickers.join());
ok(await page.evaluate(() => Object.keys(localStorage).every((k) => !k.startsWith("harmonyPreview"))), "nothing is saved under the preview's prefix");
await pill("My stickers").click();
await page.waitForSelector('[data-qz="stickers"]');
ok((await page.locator(".gm-stickers-count").innerText()) === "15 of 15 stickers", "My stickers shows 15 of 15");
await shot(page, "games-stickers-ipad");
await page.locator(".cg-exit").click();

/* pass the key */
await pill("Pass the key").click();
await page.waitForSelector('[data-qz="hand"]');
ok(await fresh() === "Lara:pass_key_start", "Pass the key logs pass_key_start");
for (let i = 1; i < SHARP_KEYS.length; i++) { await know(SHARP_KEYS[i]); await btn(i === SHARP_KEYS.length - 1 ? "Done" : "Next key").click(); }
await page.waitForSelector('[data-qz="pass-done"]');
ok(await fresh() === "", "the sharp side alone logs nothing more, as today");
await pill("Next: flat side").click();
for (let i = 0; i < FLAT_KEYS.length; i++) { await know(FLAT_KEYS[i]); await btn(i === FLAT_KEYS.length - 1 ? "Done" : "Next key").click(); }
await page.waitForSelector('[data-qz="pass-done"]');
await shot(page, "games-pass-done-ipad");
ok(await fresh() === "Lara:pass_key_complete", "both sides done logs pass_key_complete");
await pill("Play again").click();
ok(await fresh() === "Lara:pass_key_start", "Play again logs pass_key_start");
await page.locator(".cg-exit").click();
await page.waitForSelector('[data-qz="games-menu"]');

/* rebuild the circle */
await pill("Rebuild the circle").click();
await page.waitForSelector('[data-qz="rebuild"]');
ok(await fresh() === "Lara:rebuild_start", "Rebuild the circle logs rebuild_start");
await shot(page, "games-rebuild-ipad");
for (let s = 1; s <= 4; s++) {
  await pill(String(s)).click();
  await page.waitForSelector('[data-qz="hand"]');
  await know();
  await btn("Back to the circle").click();
  await page.waitForSelector('[data-qz="rebuild"]');
  ok(await fresh() === (s === 4 ? "Lara:rebuild_complete" : ""), s === 4 ? "the fourth slot logs rebuild_complete" : `slot ${s} logs nothing yet`);
}
await pill("Another round").click();
ok(await fresh() === "Lara:rebuild_start", "Another round logs rebuild_start");
await page.locator(".cg-exit").click();
await page.waitForSelector('[data-qz="games-menu"]');
await page.locator(".cg-back").click();
await page.waitForSelector('.imo-root[data-view="menu"]');
ok(page.problems.length === 0, "no errors: " + page.problems.join(" | "));

await browser.close();
process.exit(done("circle games") ? 1 : 0);
