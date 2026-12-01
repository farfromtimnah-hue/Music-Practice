// The two pages on the dev server (default http://localhost:5175/Music-Practice/):
//   - the real app, which in development talks only to the pretend sign in service inside the tab
//   - the approved preview page (immersive.html), which must still work as before
// Run: node scripts/e2e/dev-review.mjs
import { chromium, tally, toMenu, openItem, backToMenu, shot } from "./lib.mjs";

const DEV = process.env.DEV_URL || "http://localhost:5175/Music-Practice/";
const { ok, done } = tally();
const browser = await chromium.launch();
const REAL = "music-practice-api.musicpractice.workers.dev";

/* the real app in development */
{
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } });
  const page = await ctx.newPage();
  const real = [], errors = [];
  page.on("request", (r) => { if (r.url().includes(REAL)) real.push(r.method() + " " + r.url()); });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(DEV);
  await page.locator(".hy-who").first().waitFor({ timeout: 20000 });
  ok((await page.locator(".hy-who").allTextContents()).join() === "LLara,JJulia,BBernardo,HHadassah", "dev: the sign in list is the pretend one");
  await page.locator(".hy-who", { hasText: "Bernardo" }).click();
  await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  await page.locator(".hy-opt", { hasText: "Visual" }).click();
  await toMenu(page);
  ok((await page.locator('[data-hy="who"]').innerText()).replace(/\s+/g, " ") === "Bernardo Bass Visual", "dev: a pretend Face ID signs Bernardo in, to his menu");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Teacher: Face ID / Touch ID" }).click();
  await toMenu(page);
  await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(250);
  await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(250);
  await openItem(page, "View Students");
  await page.locator('[data-hy="student"]').first().waitFor();
  await page.getByRole("button", { name: "Add Student" }).click();
  await page.getByLabel("Name").fill("Review Only");
  await page.getByLabel("Parent's mobile number").fill("8135550100");
  await page.getByRole("button", { name: "I'm holding their device. Text the code now" }).click();
  await page.getByText("Code sent for Review Only").waitFor();
  ok(real.length === 0, "dev: nothing was sent to the real sign in service, even when a code was asked for: " + real.join());
  ok(errors.length === 0, "dev: no page errors: " + errors.join(" | "));
  await ctx.close();
}

/* the preview page */
{
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(DEV + "immersive.html?as=teacher");
  await toMenu(page);
  ok(await page.getByText("Preview as").count() === 1 && await page.getByText("Replay opening (preview only)").count() === 1, "preview: its Preview as and Replay opening controls are still there");
  ok(await page.locator(".imo-quiet").count() === 0, "preview: it has no Sign out button");
  await openItem(page, "Circle Games");
  ok(await page.locator('[data-qz="games-menu"]').count() === 1, "preview: Circle Games opens");
  await backToMenu(page);
  await openItem(page, "Songbook");
  ok(await page.locator(".hs-songbook").count() === 1, "preview: the Songbook opens");
  await backToMenu(page);
  await page.getByText("Replay opening (preview only)").click();
  await page.waitForFunction(() => document.querySelector(".imo-root").dataset.view === "film");
  await toMenu(page);
  ok(true, "preview: Replay opening plays the films again and returns to the menu");
  const keys = await page.evaluate(() => Object.keys(localStorage));
  ok(!keys.includes("c5Log") && !keys.includes("mp_session"), "preview: it wrote nothing to c5Log or mp_session");
  ok(errors.length === 0, "preview: no page errors: " + errors.join(" | "));
  await ctx.close();
}

await browser.close();
process.exit(done("dev server pages") ? 1 : 0);
