// The sign in panel with 1, 2, 6 and 15 names, and with long names, at every
// size. The panel stays inside the screen; the names fit or scroll inside it;
// the teacher button is always in view.
// Run: node scripts/e2e/names.mjs
import { chromium, newPage, api, APP, tally, shot, SIZES } from "./lib.mjs";

const { ok, done } = tally();
const browser = await chromium.launch();
const NAMES = ["Lara", "Julia", "Bernardo", "Manuela", "Aninha", "Hadassah", "Tomas", "Zoe", "Miguel", "Sofia", "Pedro", "Clara", "Davi", "Helena", "Rafael"];
const LONG = ["Maria Fernanda de Albuquerque Vasconcelos", "Wolfeschlegelsteinhausenbergerdorff", "Li"];
const people = (list) => list.map((name, i) => ({ name, instrument: ["keys", "guitar", "bass"][i % 3], enrolled: true }));
const SETS = { 1: NAMES.slice(0, 1), 2: NAMES.slice(0, 2), 6: NAMES.slice(0, 6), 15: NAMES, long: LONG };

for (const [label, list] of Object.entries(SETS)) {
  await api("/__reset", { people: people(list) });
  for (const size of Object.keys(SIZES)) {
    const page = await newPage(browser, size);
    await page.goto(APP);
    await page.locator(".hy-who").first().waitFor();
    const tag = `${label} names at ${SIZES[size][0]}x${SIZES[size][1]}`;
    const m = await page.evaluate(() => {
      const R = (e) => e.getBoundingClientRect();
      const panel = R(document.querySelector(".hy-panel")), box = document.querySelector(".hy-names"), b = R(box);
      const teacher = R([...document.querySelectorAll(".hy-btn")].find((x) => /Teacher/.test(x.textContent)));
      const whos = [...document.querySelectorAll(".hy-who")];
      return {
        panelIn: panel.top >= 0 && panel.left >= 0 && panel.right <= innerWidth && panel.bottom <= innerHeight,
        teacherIn: teacher.top >= panel.top && teacher.bottom <= panel.bottom + 0.5 && teacher.height >= 44,
        scrolls: box.scrollHeight > box.clientHeight + 1, pageScroll: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1,
        wide: whos.every((w) => R(w).left >= b.left - 1 && R(w).right <= b.right + 1 && w.scrollWidth <= w.clientWidth + 1),
        tall: whos.every((w) => R(w).height >= 44), count: whos.length,
        first: R(whos[0]).top >= b.top - 1 && R(whos[0]).bottom <= b.bottom + 1,
      };
    });
    ok(m.count === list.length, `${tag}: every name is listed`);
    ok(m.panelIn, `${tag}: the panel is inside the screen`);
    ok(m.teacherIn, `${tag}: the teacher button is in view inside the panel`);
    ok(!m.pageScroll, `${tag}: the page itself does not scroll`);
    ok(m.wide, `${tag}: no name is wider than the panel`);
    ok(m.tall && m.first, `${tag}: name buttons are at least 44 high and the first is in view`);
    // the last name can be reached, by scrolling inside the panel when needed
    await page.locator(".hy-who").last().scrollIntoViewIfNeeded();
    const reach = await page.evaluate(() => { const b = document.querySelector(".hy-names").getBoundingClientRect(), w = [...document.querySelectorAll(".hy-who")].pop().getBoundingClientRect(); return w.top >= b.top - 1 && w.bottom <= b.bottom + 1; });
    ok(reach, `${tag}: the last name can be reached${m.scrolls ? " by scrolling inside the panel" : ""}`);
    await shot(page, `signin-${label}-${size}`);
    // step two with the longest name
    const longest = list.slice().sort((a, b) => b.length - a.length)[0];
    await page.locator(".hy-who", { hasText: longest }).click();
    const two = await page.evaluate(() => { const R = (e) => e.getBoundingClientRect(); const p = R(document.querySelector(".hy-panel")); return [...document.querySelectorAll(".hy-panel .hy-btn, .hy-panel .hy-h1")].every((e) => R(e).left >= p.left && R(e).right <= p.right && R(e).top >= p.top && R(e).bottom <= p.bottom) && p.top >= 0 && p.bottom <= innerHeight; });
    ok(two, `${tag}: the Face ID step for "${longest.slice(0, 20)}" fits inside the panel`);
    if (label === "long" || label === "2") await shot(page, `signin-step2-${label}-${size}`);
    ok(page.problems.length === 0, `${tag}: no errors: ` + page.problems.join(" | "));
    await page.context().close();
  }
}
await api("/__reset", {});
await browser.close();
process.exit(done("sign in names") ? 1 : 0);
