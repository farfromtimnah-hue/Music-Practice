// Every menu item, through to its results and back to the menu, with the log
// lines each one must write to c5Log (same names and shape as today).
// Run: node scripts/e2e/activities.mjs
import { chromium, newPage, givePasskey, signIn, toMenu, openItem, backToMenu, logLines, api, APP, tally, shot } from "./lib.mjs";
import { FILL_ORDER, stateAt, spokenName } from "../../src/immersive/circleOrder.js";
import { GUITAR_CHORDS } from "../../src/immersive/fretData.js";

const { ok, done } = tally();
const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const start = async (name) => {
  await api("/__reset", {});
  const page = await newPage(browser, "ipad", { permissions: ["microphone"] });
  await givePasskey(page, name === "teacher" ? "Nicole" : name);
  await page.goto(APP);
  if (name !== "teacher") await page.evaluate((n) => localStorage.setItem("style_" + n, "visual"), name);
  await signIn(page, name);
  await toMenu(page);
  return page;
};
// the log lines written since the last call, as "student:type"
const fresh = async (page) => {
  const all = await logLines(page);
  const from = page.__seen || 0; page.__seen = all.length;
  for (const l of all.slice(from)) ok(typeof l.student === "string" && /^\d{4}-\d\d-\d\dT/.test(l.timestamp) && typeof l.type === "string", "log line has student, timestamp and type: " + JSON.stringify(l));
  return all.slice(from);
};
const types = (lines) => lines.map((l) => l.student + ":" + l.type).join(",");
const qbtn = (page, t) => page.locator(".qz-btn", { hasText: t });

async function playPractice(page) {
  for (let i = 0; i < 11; i++) {
    const pills = page.locator(".qz-pill:not(:disabled)");
    if (await pills.count()) await pills.first().click();
    if (await qbtn(page, "Check Answer").count()) await qbtn(page, "Check Answer").click();
    await page.locator('[data-qz="feedback"]').waitFor();
    await qbtn(page, i === 10 ? "See Results" : "Next").click();
  }
  await page.locator('[data-qz="results"]').waitFor();
}

/* ---------- a keys student ---------- */
{
  const page = await start("Lara");
  await fresh(page); // the login line

  await openItem(page, "Start Practice");
  const key = await page.locator('[data-qz="key"]').getAttribute("data-key");
  await playPractice(page);
  await shot(page, "practice-results-ipad");
  let l = await fresh(page);
  ok(types(l) === "Lara:round_start,Lara:round_complete", "Start Practice logs round_start then round_complete, got " + types(l));
  ok(l[0].key === key && l[1].key === key && l[1].total === 11 && Number.isInteger(l[1].correct) && l[1].correct >= 0 && l[1].correct <= 11, "with the key, correct and total 11: " + JSON.stringify(l[1]));
  ok(String(l[1].correct) + "/11" === (await page.locator(".qz-score").innerText()).replace(/\s/g, "") || (await page.locator('[data-qz="results"]').innerText()).includes(String(l[1].correct)), "the logged score is the score on screen");
  await qbtn(page, "Next Key").or(qbtn(page, "Next")).first().click();
  l = await fresh(page);
  ok(types(l) === "Lara:round_start", "a new round logs round_start again");
  await backToMenu(page);

  await openItem(page, "Fill in the Circle");
  l = await fresh(page);
  ok(types(l) === "Lara:circle_fill_start", "Fill in the Circle logs circle_fill_start when opened");
  for (let step = 0; !stateAt(step).done; step++) {
    const st = stateAt(step);
    if (step === 3) await page.locator(".cg-tile").filter({ hasNot: page.locator(`[aria-label="${spokenName(st.target)}"]`) }).first().click({ force: true });
    await page.locator(`.cg-tile[aria-label="${spokenName(st.target)}"]`).click();
  }
  await page.getByText("Circle complete").first().waitFor();
  await shot(page, "circle-complete-ipad");
  l = await fresh(page);
  ok(types(l) === "Lara:circle_fill_complete" && l[0].total === FILL_ORDER.length && l[0].correct <= l[0].total && l[0].correct >= l[0].total - 1, "the full circle logs circle_fill_complete with correct and total: " + JSON.stringify(l[0]));
  await page.getByRole("button", { name: "Play again" }).click();
  ok(types(await fresh(page)) === "Lara:circle_fill_start", "Play again logs circle_fill_start");
  await backToMenu(page);

  await openItem(page, "Look Up a Key");
  await page.locator('button[aria-label="E flat major"]').click();
  ok(await page.locator('[data-qz="lookup"]').getAttribute("data-key") === "Eb" && await page.locator(".lk-chord").count() === 7, "Look Up a Key shows the key and its seven chords");
  await shot(page, "lookup-ipad");
  ok((await fresh(page)).length === 0, "Look Up a Key logs nothing, as today");
  await backToMenu(page);

  await openItem(page, "Notas em Português");
  await page.locator(".qz-pill").first().click();
  for (let i = 0; i < 7; i++) { await page.locator(".qz-pill:not(:disabled)").first().click(); await qbtn(page, i === 6 ? "See Results" : "Next").click(); }
  await page.locator('[data-qz="results"]').waitFor();
  await shot(page, "notas-results-ipad");
  l = await fresh(page);
  ok(types(l) === "Lara:pt_quiz_start,Lara:pt_quiz_complete" && typeof l[0].mode === "string" && l[1].total === 7 && Number.isInteger(l[1].correct), "Notas logs pt_quiz_start with the mode and pt_quiz_complete with correct and total 7: " + JSON.stringify(l));
  await backToMenu(page);

  await openItem(page, "Keyboard Studio");
  ok(await page.locator(".hs-keyboard").count() === 1, "Keyboard Studio opens");
  await shot(page, "keyboard-ipad");
  await backToMenu(page);

  await openItem(page, "Songbook");
  ok(await page.locator(".hs-songbook").count() === 1, "Songbook opens");
  await shot(page, "songbook-ipad");
  await backToMenu(page);
  ok(page.problems.length === 0, "keys student: no errors: " + page.problems.join(" | "));
  await page.context().close();
}

/* ---------- a guitar student ---------- */
{
  const page = await start("Julia");
  await fresh(page);
  await openItem(page, "Chord Diagrams");
  await page.waitForSelector('[data-fq="quiz"]');
  ok(types(await fresh(page)) === "Julia:chord_quiz_start", "Chord Diagrams logs chord_quiz_start");
  let right = 0;
  const total = GUITAR_CHORDS.length;
  for (let i = 0; i < total; i++) {
    const name = await page.locator('[data-fq="quiz"]').getAttribute("data-chord");
    const ch = GUITAR_CHORDS.find((c) => c.name === name);
    if (i % 4 === 3) { await page.locator(".hx-btn", { hasText: "Show Me" }).click(); }
    else {
      for (const c of ch.frets.map((f, s) => (f > 0 ? `${s}-${f}` : null)).filter(Boolean)) await page.locator(`[data-cell="${c}"]`).click({ force: true });
      await page.locator(".hx-btn", { hasText: "Check Answer" }).click();
      right++;
    }
    await page.locator(".hx-btn.is-main").click();
  }
  await page.waitForSelector('[data-fq="results"]');
  await shot(page, "chords-results-ipad");
  let l = await fresh(page);
  ok(types(l) === "Julia:chord_quiz_complete" && l[0].correct === right, `Chord Diagrams ends on Next: chord_quiz_complete with correct ${right}, got ` + JSON.stringify(l));
  await page.locator(".hx-btn", { hasText: "Play Again" }).click();
  ok(types(await fresh(page)) === "Julia:chord_quiz_start", "Play Again logs chord_quiz_start");
  for (let i = 0; i < total; i++) await page.locator(".hx-btn", { hasText: "Skip" }).click();
  await page.waitForSelector('[data-fq="results"]');
  l = await fresh(page);
  ok(types(l) === "Julia:chord_quiz_complete" && !("correct" in l[0]), "ending on Skip: chord_quiz_complete with no correct count, as today");
  await backToMenu(page);

  await openItem(page, "Tuner");
  await page.waitForTimeout(1500);
  ok(await page.locator(".hs-tuner").count() === 1, "Tuner opens");
  await shot(page, "tuner-ipad");
  await backToMenu(page);
  ok(page.problems.length === 0, "guitar student: no errors: " + page.problems.join(" | "));
  await page.context().close();
}

/* ---------- a bass student ---------- */
{
  const page = await start("Bernardo");
  await fresh(page);
  await openItem(page, "Bass Fretboard");
  await page.waitForSelector('[data-fq="modes"]');
  await shot(page, "bass-modes-ipad");
  await page.locator(".hx-btn", { hasText: "Study" }).click();
  await page.waitForSelector('[data-fq="study"]');
  await page.locator(".hx-btn", { hasText: "Back to Modes" }).click();
  ok((await fresh(page)).length === 0, "Study logs nothing, as today");
  for (const [mode, label, total] of [["string", "String Names", 4], ["find", "Find the Note", 10], ["name", "Name That Note", 10]]) {
    await page.locator(".hx-btn", { hasText: label }).click();
    await page.waitForSelector('[data-fq="quiz"]');
    for (let i = 0; i < total; i++) {
      if (mode === "find") await page.locator('[data-cell="0-1"]').click({ force: true });
      else await page.locator(".fq-opts .hx-btn").first().click();
      await page.locator('[data-fq="feedback"]').waitFor();
      await page.locator(".hx-btn.is-main").click();
    }
    await page.waitForSelector('[data-fq="results"]');
    const l = await fresh(page);
    ok(types(l) === "Bernardo:bass_quiz_start,Bernardo:bass_quiz_complete" && l[0].mode === mode && l[1].mode === mode && l[1].total === total && Number.isInteger(l[1].correct),
      `Bass ${label}: bass_quiz_start and bass_quiz_complete with mode, correct and total ${total}: ` + JSON.stringify(l.map((x) => [x.type, x.mode, x.correct, x.total])));
    if (mode === "find") await shot(page, "bass-results-ipad");
    await page.locator(".hx-btn", { hasText: "Switch Mode" }).click();
    await page.waitForSelector('[data-fq="modes"]');
  }
  await backToMenu(page);
  ok(page.problems.length === 0, "bass student: no errors: " + page.problems.join(" | "));
  await page.context().close();
}

/* ---------- the teacher ---------- */
{
  const page = await start("teacher");
  await openItem(page, "Preview This Key");
  ok(await page.locator('[data-qz="lock"]').getAttribute("data-key") === "", "Preview This Key opens with no key locked");
  await page.locator('button[aria-label="Lock A flat"]').click();
  ok(await page.locator('[data-qz="lock"]').getAttribute("data-key") === "Ab", "tapping a key locks it");
  await shot(page, "preview-key-locked-ipad");
  await page.locator(".qz-pill", { hasText: "Preview This Key" }).click();
  ok(await page.locator('[data-qz="key"]').getAttribute("data-key") === "Ab", "the round uses the locked key");
  await playPractice(page);
  let l = await fresh(page);
  ok(types(l) === "teacher:round_start,teacher:round_complete" && l[0].key === "Ab", "the teacher's round is logged under teacher, with the locked key");
  await backToMenu(page);
  await openItem(page, "Preview This Key");
  ok(await page.locator('[data-qz="lock"]').getAttribute("data-key") === "Ab", "the lock is still there on return");
  await page.locator(".qz-pill", { hasText: "Unlock" }).click();
  ok(await page.locator('[data-qz="lock"]').getAttribute("data-key") === "", "Unlock clears it");
  await backToMenu(page);

  await openItem(page, "Fill in the Circle");
  ok(types(await fresh(page)) === "teacher:circle_fill_start", "teacher: Fill in the Circle logs under teacher");
  await backToMenu(page);

  await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(300);
  await openItem(page, "Notas em Português");
  await page.locator(".qz-pill").first().click();
  l = await fresh(page);
  ok(l.length === 1 && l[0].type === "pt_quiz_start" && l[0].student === "", "teacher: Notas is logged with an empty student name, exactly as today");
  await backToMenu(page);
  for (const [label, cls] of [["Chord Diagrams", ".hs-chords"], ["Bass Fretboard", ".hs-bass"], ["Keyboard Studio", ".hs-keyboard"], ["Tuner", ".hs-tuner"]]) {
    await openItem(page, label);
    ok(await page.locator(cls).count() === 1, "teacher: " + label + " opens");
    await backToMenu(page);
  }
  await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(300);
  for (const [label, cls, file] of [["Cut Capo Studio", ".hs-cutcapo", "cutcapo"], ["Open Voicings Studio", ".hs-openvoicings", "openvoicings"], ["Rich Voicings Piano Studio", ".hs-richvoicings", "richvoicings"]]) {
    await openItem(page, label);
    ok(await page.locator(cls).count() === 1, "teacher: " + label + " opens");
    await shot(page, file + "-ipad");
    await backToMenu(page);
  }
  ok(page.problems.length === 0, "teacher: no errors: " + page.problems.join(" | "));
  await page.context().close();
}

await browser.close();
process.exit(done("activities") ? 1 : 0);
