// The 15 minute lock, in a real browser on the production build.
// Run: node scripts/e2e/lock.mjs
import { chromium, newPage, givePasskey, signIn, toMenu, openItem, api, APP, tally, shot } from "./lib.mjs";

const { ok, done } = tally();
const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const view = (page) => page.locator(".imo-root").getAttribute("data-view");
const MIC = () => {
  const streams = [];
  const md = navigator.mediaDevices, real = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => { const s = await real(c); streams.push(s); return s; };
  window.__liveTracks = () => streams.reduce((n, s) => n + s.getTracks().filter((t) => t.readyState === "live").length, 0);
};
const start = async (name, style = "visual") => {
  const page = await newPage(browser, "ipad", { permissions: ["microphone"] });
  await page.addInitScript(MIC);
  await page.clock.install();
  await givePasskey(page, name === "teacher" ? "Nicole" : name);
  await page.goto(APP);
  if (name !== "teacher") await page.evaluate(([n, s]) => localStorage.setItem("style_" + n, s), [name, style]);
  await signIn(page, name);
  await toMenu(page);
  return page;
};
const idle = async (page, mins) => { await page.clock.fastForward(mins * 60 * 1000); await page.waitForTimeout(200); };

/* 1. A student in the middle of a round */
{
  await api("/__reset", {});
  const page = await start("Lara");
  await openItem(page, "Start Practice");
  await page.locator(".qz-pill, .cg-tile, [class*=pill]").first().waitFor();
  const before = await page.locator('[data-qz="key"]').getAttribute("data-key");
  await idle(page, 14.9);
  ok(await page.locator(".hy-lock").count() === 0, "14.9 minutes idle: not locked yet");
  await page.mouse.click(5, 5); // any touch starts the wait again
  await idle(page, 14.9);
  ok(await page.locator(".hy-lock").count() === 0, "a touch started the 15 minutes again");
  await idle(page, 0.2);
  ok(await page.locator(".hy-lock").isVisible(), "15 minutes idle: the lock shows");
  const lock = await page.locator(".hy-lock").evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, text: el.textContent, kids: el.children.length, r: el.getBoundingClientRect().toJSON() }));
  ok(lock.bg === "rgb(0, 0, 0)" && lock.text === "" && lock.kids === 0 && lock.r.width === 1194 && lock.r.height === 834, "the lock is a plain black screen that fills the page");
  ok(await page.locator(".hy-under").evaluate((el) => el.hasAttribute("inert") && getComputedStyle(el).visibility === "hidden"), "the room under the lock cannot be seen or used");
  await shot(page, "lock-ipad");
  await idle(page, 30);
  await page.locator(".hy-lock").click();
  ok(await page.locator('[data-hy="chosen"]').textContent() === "Lara", "a tap goes to the Face ID step for the remembered person");
  ok(await page.locator(".hy-who").count() === 0, "not to the name list");
  await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  await page.waitForSelector(".hy-panel", { state: "detached" });
  ok(await view(page) === "seated", "after sign in: back in the activity, not the menu");
  ok(await page.locator('[data-qz="key"]').getAttribute("data-key") === before, "the same round is still there (key " + before + ")");
  ok(await page.locator(".imo-video").evaluateAll((v) => v.every((x) => x.paused || x.ended)), "the films did not replay");
  ok(await page.locator(".hy-under").evaluate((el) => !el.hasAttribute("inert")), "the room can be used again");
  ok(page.problems.length === 0, "no errors: " + page.problems.join(" | "));
  await page.context().close();
}

/* 2. The Tuner lets go of the microphone while locked */
{
  await api("/__reset", {});
  const page = await start("Julia");
  await openItem(page, "Tuner");
  await page.waitForTimeout(3000);
  await idle(page, 15.1);
  await page.waitForTimeout(800);
  ok(await page.locator(".hy-lock").isVisible(), "tuner open: the lock shows");
  ok(await page.evaluate(() => window.__liveTracks()) === 0, "locked: no microphone track is live, found " + await page.evaluate(() => window.__liveTracks()));
  await page.locator(".hy-lock").click();
  await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  await page.waitForSelector(".hy-panel", { state: "detached" });
  ok(await page.locator(".hs-tuner").count() === 1, "after sign in: back on the Tuner");
  await page.getByRole("button", { name: "Back to menu" }).first().click();
  await page.waitForTimeout(900);
  ok(await page.evaluate(() => window.__liveTracks()) === 0, "left the Tuner: no microphone track is live");
  await page.context().close();
}

/* 3. The teacher */
{
  await api("/__reset", {});
  const page = await start("teacher");
  await idle(page, 15.1);
  await page.locator(".hy-lock").click();
  ok(await page.locator('[data-hy="chosen"]').textContent() === "Teacher", "teacher: the Face ID step says Teacher");
  await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  await page.waitForSelector(".hy-panel", { state: "detached" });
  ok(await view(page) === "menu" && await page.locator(".imo-video").evaluateAll((v) => v.every((x) => x.paused || x.ended)), "teacher: back on the menu, no films");
  await page.context().close();
}

/* 4. Somebody else signs in at the lock: a new arrival, not the old room */
{
  await api("/__reset", {});
  const page = await start("Lara");
  await givePasskey(page, "Julia");
  await page.evaluate(() => localStorage.setItem("style_Julia", "auditory"));
  await openItem(page, "Look Up a Key");
  await idle(page, 15.1);
  await page.locator(".hy-lock").click();
  await page.getByRole("button", { name: "Back" }).click();
  ok(await page.locator(".hy-who").count() === 4, "Back from the Face ID step shows the name list");
  ok(await page.locator(".hy-under").evaluate((el) => el.hasAttribute("inert")), "the first person's room is still hidden");
  await signIn(page, "Julia");
  await page.waitForSelector(".hy-panel", { state: "detached" });
  ok(await view(page) === "film", "a different person: their own arrival, the films play");
  await toMenu(page);
  ok((await page.locator('[data-hy="who"]').innerText()).startsWith("Julia"), "the menu is the new person's");
  ok(await page.locator(".imo-hud .imo-btn", { hasText: "Chord Diagrams" }).count() === 1 && await page.locator(".imo-hud .imo-btn", { hasText: "Keyboard Studio" }).count() === 0, "with the new person's instrument");
  await page.context().close();
}

/* 5. The session is gone when the lock is tapped */
{
  await api("/__reset", {});
  const page = await start("Lara");
  await idle(page, 15.1);
  await page.evaluate(() => localStorage.removeItem("mp_session"));
  await page.locator(".hy-lock").click();
  await page.waitForSelector(".hy-who");
  ok(await page.locator(".imo-root").count() === 0, "no session left: the name list, and the room is gone");
  await page.context().close();
}

await browser.close();
process.exit(done("lock") ? 1 : 0);
