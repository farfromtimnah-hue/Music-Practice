// The hand game takes a letter with one tap, forgives a sliding click and a drop
// that misses the finger, and never leaves a dragged letter stuck.
// Run: node scripts/e2e/hand-tap.mjs
import { chromium, SIZES, newPage, givePasskey, signIn, toMenu, openItem, api, tally } from "./lib.mjs";

const { ok, done } = tally();
SIZES.laptop = [1280, 720, 2];
await api("/__reset", {});
const browser = await chromium.launch();
for (const [size, touch] of [["laptop", false], ["ipad", true]]) {
  const page = await newPage(browser, size, { hasTouch: touch });
  await givePasskey(page, "Lara");
  await page.goto("http://localhost:4181/Music-Practice/");
  await page.evaluate(() => localStorage.setItem("style_Lara", "visual"));
  await signIn(page, "Lara");
  await toMenu(page);
  await openItem(page, "Circle Games");
  await page.locator(".imo-stage button", { hasText: "Fill the circle with" }).first().click();
  await page.waitForSelector(".gm-hand", { timeout: 15000 });
  await page.waitForTimeout(1200);
  const fingers = () => page.evaluate(() => [...document.querySelectorAll(".gm-finger")].map((f) => f.querySelector("text").textContent || "-").join(" "));
  const msg = () => page.evaluate(() => document.querySelector(".gm-msg")?.textContent);
  const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const tile = (l) => `.gm-letter[aria-label="${l}"]`;
  const press = async (l) => { const p = await mid(tile(l)); if (touch) await page.touchscreen.tap(...p); else await page.mouse.click(...p); await page.waitForTimeout(450); };
  const drag = async (l, to) => { const [x, y] = await mid(tile(l)); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(to[0], to[1], { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(450); };
  await press("B");
  ok(await fingers() === "C ? - - -" && await msg() === "Try again", size + ": a wrong letter says Try again");
  await press("D");
  ok(await fingers() === "C D ? - -", size + ": one tap places the letter, got " + await fingers());
  { const [x, y] = await mid(tile("E")); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 14, y + 4); await page.mouse.up(); await page.waitForTimeout(450); }
  ok(await fingers() === "C D E ? -", size + ": a click that slides still places it, got " + await fingers());
  const panel = await page.locator(".qz-panel").first().boundingBox();
  await drag("F", [panel.x + 30, panel.y + panel.height - 30]);
  ok(await fingers() === "C D E F ?", size + ": a drag that misses the finger but lands on the panel places it, got " + await fingers());
  await drag("G", [5, size === "laptop" ? 712 : 826]);
  ok(await fingers() === "C D E F ?" && await msg() === "", size + ": a drag let go off the panel is put back, nothing stuck, got " + await fingers() + " / " + await msg());
  ok(await page.locator(".gm-ghost").count() === 0, size + ": no dragged letter left behind");
  await press("G");
  ok(await page.locator('[data-qz="hand-done"]').count() === 1, size + ": the last tap solves the question");
  ok(page.problems.filter((p) => !/fonts\.g/.test(p)).length === 0, size + ": no errors " + page.problems.slice(0, 3).join(" | "));
}
await browser.close();
process.exit(done("hand tap") ? 1 : 0);
