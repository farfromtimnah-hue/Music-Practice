// The films never block the app. If a film fails, hangs for 6 seconds, or the
// device is offline, the menu shows over the still picture, with no error wall.
// Run: node scripts/e2e/film-fallback.mjs
import { chromium, newPage, openItem, backToMenu, api, APP, tally, shot } from "./lib.mjs";

const { ok, done } = tally();
const browser = await chromium.launch();
const remembered = async (page, session = { name: "Julia", instrument: "guitar" }) => {
  await page.goto(APP);
  await page.evaluate((s) => { localStorage.setItem("mp_session", JSON.stringify({ ...s, at: 1 })); localStorage.setItem("style_" + s.name, "visual"); }, session);
};
const menuIn = async (page, ms) => {
  const t0 = Date.now();
  try { await page.waitForSelector('.imo-root[data-view="menu"]', { timeout: ms }); } catch (e) { return -1; }
  return Date.now() - t0;
};
const noWall = async (page, tag) => {
  ok(await page.getByText(/did not load|Retry|Check the connection/).count() === 0, `${tag}: no error wall`);
  ok(await page.locator(".imo-still").evaluate((i) => i.complete && i.naturalWidth > 0), `${tag}: the still picture of the final frame shows`);
  ok(await page.locator("video").count() === 0, `${tag}: the films are taken away`);
};
const songbookWorks = async (page, tag) => {
  await openItem(page, "Songbook");
  ok(await page.locator(".hs-songbook").count() === 1, `${tag}: the Songbook opens`);
  await backToMenu(page);
};
const quiet = (page) => { page.problems.length = 0; };

await api("/__reset", {});

/* a. the first film is missing */
{
  const page = await newPage(browser, "ipad");
  await page.route("**/arrival.mp4", (r) => r.fulfill({ status: 404, body: "gone" }));
  await remembered(page); quiet(page);
  await page.reload();
  const ms = await menuIn(page, 5000);
  ok(ms >= 0 && ms < 5000, "first film missing: the menu shows quickly (" + ms + " ms)");
  await noWall(page, "first film missing");
  await songbookWorks(page, "first film missing");
  await shot(page, "menu-fallback-ipad");
  await page.context().close();
}

/* b. the second film fails */
{
  const page = await newPage(browser, "ipad");
  await page.route("**/to-piano.mp4", (r) => r.abort());
  await remembered(page); quiet(page);
  await page.reload();
  const ms = await menuIn(page, 20000);
  ok(ms >= 0, "second film fails: the menu still shows (" + ms + " ms)");
  await noWall(page, "second film fails");
  await page.context().close();
}

/* c. both films hang and never answer */
{
  const page = await newPage(browser, "ipad");
  await page.route("**/*.mp4", () => { /* never answered */ });
  await remembered(page); quiet(page);
  await page.reload();
  await page.waitForSelector(".imo-root");
  const t0 = Date.now();
  await page.waitForTimeout(4500);
  ok(await page.locator(".imo-root").getAttribute("data-view") === "film", "films hang: still waiting at 4.5 seconds");
  const ms = await menuIn(page, 6000);
  const total = Date.now() - t0;
  ok(ms >= 0 && total >= 5500 && total <= 8500, "films hang: the menu shows at about 6 seconds (" + total + " ms)");
  await noWall(page, "films hang");
  await songbookWorks(page, "films hang");
  await page.context().close();
}

/* d. a film starts, then stops arriving part way through */
{
  const page = await newPage(browser, "ipad");
  await remembered(page); quiet(page);
  await page.reload();
  await page.waitForFunction(() => { const v = document.querySelector(".imo-video"); return v && v.currentTime > 0.5; });
  await page.evaluate(() => { const v = document.querySelector(".imo-video"); v.pause(); v.play = () => Promise.resolve(); });
  const ms = await menuIn(page, 9000);
  ok(ms >= 5000 && ms <= 8500, "a film that stops moving: the menu shows about 6 seconds later (" + ms + " ms)");
  await page.context().close();
}

/* e. offline, after one visit */
{
  const page = await newPage(browser, "ipad");
  await remembered(page);
  await page.reload();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  // One more visit with a connection. As in today's app, the two chart fonts
  // are saved on the device the first time they are fetched with the service worker in charge.
  await page.reload();
  await page.waitForFunction(() => document.fonts.check('600 16px "Oswald"') && document.fonts.check('400 16px "Source Sans 3"'), null, { timeout: 20000 });
  await page.waitForTimeout(800);
  await page.context().setOffline(true); quiet(page);
  await page.reload();
  const ms = await menuIn(page, 5000);
  ok(ms >= 0, "offline: the app opens and the menu shows (" + ms + " ms)");
  await noWall(page, "offline");
  await openItem(page, "Songbook");
  await page.locator('input[placeholder^="Search title"]').waitFor({ timeout: 10000 });
  ok(await page.locator(".hs-songbook").count() === 1, "offline: the Songbook opens");
  await page.locator('input[placeholder^="Search title"]').fill("Touch of Heaven");
  await page.locator(".sb-item").first().click();
  await page.locator(".sb-fixed .sb-body").waitFor();
  ok((await page.locator(".sb-fixed .sb-body").innerText()).length > 200, "offline: a chart from the library opens and shows its words");
  ok(await page.evaluate(() => document.fonts.check('600 16px "Oswald"') && document.fonts.check('400 16px "Source Sans 3"')), "offline: the chart's two fonts come from the device");
  await page.locator(".sb-fixed button").first().click();
  await shot(page, "songbook-offline-ipad");
  await backToMenu(page);
  // Offline, three things cannot be reached and are not needed: the films, the set list service and the sign in list.
  const failed = page.problems.filter((p) => !/ltc-api|\.mp4|127\.0\.0\.1:8799/.test(p));
  ok(failed.length === 0, "offline: every file the app itself needs came from the device: " + failed.join(" | "));
  await page.context().setOffline(false);
  await page.context().close();
}

/* g. a tool whose code cannot be loaded: a small message, not a blank app */
{
  const page = await newPage(browser, "ipad", { serviceWorkers: "block" });
  await page.route("**/*.mp4", (r) => r.abort());
  await page.route(/assets\/CutCapoSheet.*\.js/, (r) => r.abort());
  await remembered(page, { name: "__teacher__" }); quiet(page);
  await page.reload();
  await menuIn(page, 8000);
  await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(300);
  await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(300);
  await openItem(page, "Cut Capo Studio");
  await page.locator('[data-hy="tool-failed"]').waitFor({ timeout: 8000 });
  ok(await page.locator(".imo-root").count() === 1, "a tool that cannot load: the app is still there, with a short message");
  await backToMenu(page);
  await openItem(page, "View Students");
  ok(await page.locator(".hs-students").count() === 1, "and the other tools still open");
  await page.context().close();
}

/* f. even the still picture and the seated picture are missing */
{
  const page = await newPage(browser, "ipad");
  await page.route("**/*.mp4", (r) => r.abort());
  await page.route("**/menu-still.jpg", (r) => r.abort());
  await page.route("**/seated-all-up.png", (r) => r.abort());
  await remembered(page); quiet(page);
  await page.reload();
  const ms = await menuIn(page, 8000);
  ok(ms >= 0, "nothing loads but the app: the menu still shows");
  ok(await page.getByText(/did not load|Retry/).count() === 0, "nothing loads: no error wall");
  await songbookWorks(page, "nothing loads");
  await page.context().close();
}

await browser.close();
process.exit(done("film fallback") ? 1 : 0);
