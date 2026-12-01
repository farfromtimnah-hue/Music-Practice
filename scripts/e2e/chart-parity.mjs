// The Songbook chart is parked: it must render as it does today. This opens
// the same song in a build of today's live version (OLD_URL) and in this build
// (APP_URL), at the same screen sizes, and compares the chart: the fitted type
// size, the number of columns, the fonts, and the place and size of every line.
// Run: OLD_URL=http://localhost:4186/Music-Practice/ node scripts/e2e/chart-parity.mjs
import { chromium, tally, shot, APP, SIZES } from "./lib.mjs";

const OLD = process.env.OLD_URL;
if (!OLD) { console.log("Set OLD_URL to a served build of the live version"); process.exit(2); }
const { ok, done } = tally();
const browser = await chromium.launch();
const SONGS = (process.env.SONGS || "This Is Amazing Grace,Cordeiro E Leão,Touch of Heaven").split(",");
const SIZES_TO_TRY = ["ipad", "desk", "phoneWide", "port"];

async function open(url, size, isNew) {
  const [w, h, d] = SIZES[size];
  // Service workers are off here so both versions are read straight from their servers.
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, serviceWorkers: "block" });
  await ctx.route(/workers\.dev/, (r) => r.abort()); // no sign in service and no set list: the library on the device is used
  const page = await ctx.newPage();
  await page.goto(url);
  await page.evaluate(() => localStorage.setItem("mp_session", JSON.stringify({ name: "__teacher__", at: 1 })));
  await page.goto(url + "#songbook");
  await page.reload();
  await page.locator('input[placeholder^="Search title"]').waitFor({ timeout: 20000 });
  // Both versions get the chart's two fonts fully loaded before a chart is fitted, so the comparison is like for like.
  const loaded = await page.evaluate(async (faces) => { await Promise.all(faces.map((f) => document.fonts.load(f))); await document.fonts.ready; return faces.every((f) => document.fonts.check(f)); },
    ['400 16px "Oswald"', '600 16px "Oswald"', '700 16px "Oswald"', '300 16px "Source Sans 3"', '400 16px "Source Sans 3"', '600 16px "Source Sans 3"', '700 16px "Source Sans 3"']);
  ok(loaded, `${SIZES[size][0]}x${SIZES[size][1]} ${isNew ? "now" : "today"}: Oswald and Source Sans 3 are loaded`);
  return page;
}

async function chart(page, song) {
  await page.locator('input[placeholder^="Search title"]').fill(song);
  const item = page.locator(".sb-item").first();
  await item.waitFor({ timeout: 8000 });
  const title = await item.locator(".sb-item-title").innerText();
  // Each chart is opened twice and the second opening is measured. In today's
  // version the very first chart on a fresh page can be fitted a moment before
  // a font weight arrives, and comes out one small step different. That is a
  // property of today's version, not something this build changes.
  for (let pass = 0; pass < 2; pass++) {
    await page.locator(".sb-item").first().click();
    await page.locator(".sb-fixed .sb-body").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900); // the fit settles
    if (pass === 0) { await page.locator(".sb-fixed button").first().click(); await item.waitFor(); }
  }
  const m = await page.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
    const body = document.querySelector(".sb-fixed .sb-body");
    const fit = body.querySelector(".sb-fit") || body;
    const cs = getComputedStyle(fit);
    const lines = [...fit.querySelectorAll("*")].filter((e) => e.children.length === 0 && e.textContent.trim()).map((e) => {
      const s = getComputedStyle(e);
      return { t: e.textContent.trim().slice(0, 24), r: R(e), f: s.fontFamily.split(",")[0].replace(/["']/g, ""), z: s.fontSize, w: s.fontWeight };
    });
    const used = new Set(); document.fonts.forEach((f) => { if (f.status === "loaded") used.add(f.family.replace(/["']/g, "")); });
    return { fs: fit.style.getPropertyValue("--sbfs") || cs.getPropertyValue("--sbfs"), cols: cs.columnCount, fontSize: cs.fontSize, body: R(body), fit: R(fit), count: lines.length, lines, loaded: [...used].sort().join(",") };
  });
  return { title, ...m };
}

for (const size of SIZES_TO_TRY) {
  const a = await open(OLD, size, false);
  const b = await open(APP, size, true);
  for (const song of SONGS) {
    const tag = `${SIZES[size][0]}x${SIZES[size][1]} "${song}"`;
    const x = await chart(a, song), y = await chart(b, song);
    ok(x.title === y.title, `${tag}: the same song opens (${x.title} / ${y.title})`);
    ok(x.fs === y.fs && x.fontSize === y.fontSize, `${tag}: the fitted type size is the same (today ${x.fs}, now ${y.fs})`);
    ok(x.cols === y.cols, `${tag}: the same number of columns (today ${x.cols}, now ${y.cols})`);
    ok(JSON.stringify(x.body) === JSON.stringify(y.body) && JSON.stringify(x.fit) === JSON.stringify(y.fit), `${tag}: the chart box is the same (today ${x.body}, now ${y.body})`);
    ok(x.count === y.count && x.count > 10, `${tag}: the same number of pieces of text (${x.count} / ${y.count})`);
    const diff = [];
    for (let i = 0; i < Math.min(x.lines.length, y.lines.length); i++) {
      const p = x.lines[i], q = y.lines[i];
      if (p.t !== q.t || p.f !== q.f || p.z !== q.z || p.w !== q.w || p.r.some((v, k) => Math.abs(v - q.r[k]) > 0.5)) diff.push(`"${p.t}" today ${p.f} ${p.z} at ${p.r} / now ${q.f} ${q.z} at ${q.r}`);
    }
    ok(diff.length === 0, `${tag}: every piece of text has the same words, font, size and place. ${diff.length} differ. First: ${diff.slice(0, 2).join(" ; ")}`);
    if (song === SONGS[0]) { await shot(a, `chart-today-${size}`); await shot(b, `chart-now-${size}`); }
    for (const p of [a, b]) { await p.locator(".sb-fixed button").first().click(); await p.locator('input[placeholder^="Search title"]').waitFor(); }
  }
  await a.context().close(); await b.context().close();
}
await browser.close();
process.exit(done("chart parity") ? 1 : 0);
