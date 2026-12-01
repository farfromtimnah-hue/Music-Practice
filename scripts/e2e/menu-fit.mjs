// Every menu button is on screen and can be tapped, at every size, for every
// role. The three short sizes are a phone on its side inside Safari with its
// bars showing. The page is sized to the real visible viewport.
// Run: node scripts/e2e/menu-fit.mjs
import { chromium, newPage, toMenu, api, APP, tally, shot, SIZES } from "./lib.mjs";

const { ok, done } = tally();
const browser = await chromium.launch();
const WHO = {
  keys: { name: "Lara", instrument: "keys" }, guitar: { name: "Julia", instrument: "guitar" },
  bass: { name: "Bernardo", instrument: "bass" }, teacher: { name: "__teacher__" },
};
const ONLY = process.env.ONLY_SIZES ? process.env.ONLY_SIZES.split(",") : Object.keys(SIZES);

// Each button: fully inside the page, at least 44 high, and the top thing at its own middle.
const measure = (page) => page.evaluate(() => {
  const out = [];
  document.querySelectorAll(".imo-hud .imo-btn, .imo-quiet").forEach((b) => {
    const r = b.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    out.push({ label: b.textContent.trim(), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
      inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, hit: !!top && (top === b || b.contains(top)) });
  });
  const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const clash = [];
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) if (over(out[i], out[j])) clash.push(out[i].label + " / " + out[j].label);
  const who = document.querySelector('[data-hy="who"]').getBoundingClientRect();
  const root = document.querySelector(".imo-root").getBoundingClientRect();
  return { out, clash, whoInside: who.left >= 0 && who.right <= innerWidth && who.bottom <= innerHeight, rootH: Math.round(root.height) };
});

for (const size of ONLY) {
  for (const [role, session] of Object.entries(WHO)) {
    await api("/__reset", {});
    const page = await newPage(browser, size);
    await page.goto(APP);
    await page.evaluate((s) => { localStorage.setItem("mp_session", JSON.stringify({ ...s, at: 1 })); localStorage.setItem("style_" + s.name, "visual"); }, session);
    await page.reload();
    await toMenu(page);
    const groups = role === "teacher" ? 3 : 1;
    for (let g = 0; g < groups; g++) {
      const m = await measure(page);
      const tag = `${size} ${SIZES[size][0]}x${SIZES[size][1]} ${role}${groups > 1 ? " group " + (g + 1) : ""}`;
      const bad = m.out.filter((b) => !b.inside).map((b) => `${b.label} at y ${b.y}`);
      ok(bad.length === 0, `${tag}: every button is on screen. Off screen: ${bad.join(", ")}`);
      const covered = m.out.filter((b) => !b.hit).map((b) => b.label);
      ok(covered.length === 0, `${tag}: every button can be tapped. Covered: ${covered.join(", ")}`);
      const small = m.out.filter((b) => b.h < 44).map((b) => `${b.label} ${b.h}`);
      ok(small.length === 0, `${tag}: every button is at least 44 high. Too small: ${small.join(", ")}`);
      ok(m.clash.length === 0, `${tag}: no two buttons overlap. Overlapping: ${m.clash.join(", ")}`);
      ok(m.whoInside, `${tag}: the name line is on screen`);
      ok(m.rootH === SIZES[size][1], `${tag}: the room is as tall as the visible page (${m.rootH})`);
      await shot(page, `menu-${role}${groups > 1 ? "-g" + (g + 1) : ""}-${size}`);
      if (groups > 1) { await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(300); }
    }
    await page.context().close();
  }
}

/* The real visible viewport: when the browser shows less than the window (its
   bars are in the way), the room shrinks to the visible part. */
{
  const page = await newPage(browser, "phoneWide");
  await page.addInitScript(() => {
    const vv = window.visualViewport;
    let h = null;
    Object.defineProperty(vv, "height", { get: () => (h == null ? window.innerHeight : h) });
    window.__bars = (px) => { h = px; vv.dispatchEvent(new Event("resize")); };
  });
  await page.goto(APP);
  await page.evaluate(() => { localStorage.setItem("mp_session", JSON.stringify({ name: "Julia", instrument: "guitar", at: 1 })); localStorage.setItem("style_Julia", "visual"); });
  await page.reload();
  await toMenu(page);
  await page.evaluate(() => window.__bars(300));
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const root = document.querySelector(".imo-root").getBoundingClientRect();
    const bottoms = [...document.querySelectorAll(".imo-hud .imo-btn, .imo-quiet")].map((b) => b.getBoundingClientRect()).map((x) => [x.top, x.bottom]);
    return { rootH: root.height, ok: bottoms.every(([t, b]) => t >= 0 && b <= 300) };
  });
  ok(r.rootH === 300, "bars showing (402 window, 300 visible): the room shrinks to 300, got " + r.rootH);
  ok(r.ok, "bars showing: every button is inside the visible 300");
  await page.context().close();
}

await browser.close();
process.exit(done("menu fit") ? 1 : 0);
