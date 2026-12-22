// Every menu item, through to its results and back to the menu, with the log
// lines each one must write to c5Log (same names and shape as today).
// Run: node scripts/e2e/activities.mjs
import { chromium, newPage, givePasskey, signIn, toMenu, openItem, backToMenu, logLines, api, APP, tally, shot } from "./lib.mjs";
import { FILL_ORDER, SHARP_KEYS, FLAT_KEYS, stateAt, spokenName } from "../../src/immersive/circleOrder.js";
import { scaleByName, PC } from "../../src/keyboard/theory.js";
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

// Fill in the Circle, the no hand game: each key of one side, in order, is a count, the names, then the piano.
const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"], FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];
const LETTER_ROW = ["A", "B", "C", "D", "E", "F", "G"]; // the order of the name buttons, as in the hand game
const BLACK_PCS = [1, 3, 6, 8, 10];
// Press the first key shown on screen with this pitch (the piano shows only the part the scale needs).
const pressKey = async (page, pc) => {
  const frame = await page.locator(".kbs-kbwrap svg").boundingBox();
  const keys = page.locator(".kbs-kbwrap [data-midi]");
  const n = await keys.count();
  let best = null;
  for (let i = 0; i < n; i++) {
    const midi = +(await keys.nth(i).getAttribute("data-midi"));
    if (midi % 12 !== pc) continue;
    const box = await keys.nth(i).boundingBox();
    if (box.x < frame.x || box.x + box.width > frame.x + frame.width) continue; // cropped out of view
    if (!best || midi < best.midi) best = { midi, box };
  }
  const { midi, box } = best;
  const black = BLACK_PCS.includes(midi % 12);
  await page.mouse.click(box.x + box.width / 2, black ? box.y + box.height * 0.3 : box.y + box.height - 10);
};
async function playSide(page, keys, side, tag) {
  for (const k of keys) {
    const n = side === "sharp" ? SHARP_KEYS.indexOf(k) : FLAT_KEYS.indexOf(k) + 1;
    const mark = side === "sharp" ? "#" : "b";
    const names = (side === "sharp" ? SHARP_ORDER : FLAT_ORDER).slice(0, n).map((l) => l + mark);
    // 1. how many
    await page.locator(`[data-qz="count"][data-key="${k}"]`).waitFor();
    ok(await page.locator(".qz-btn").count() === 0, `${tag} ${k}: no Check or Next button on the count`);
    const wrongCount = (n + 3) % 8;
    await page.locator(".qz-pill").nth(wrongCount).click();
    ok(await page.locator(".qz-pill.is-wrong").count() === 1 && await page.locator('[data-qz="count"]').count() === 1, `${tag} ${k}: a wrong count shows as wrong and stays on the count`);
    await page.locator(".qz-pill").nth(n).click();
    // 2. which ones, in order
    if (n > 0) {
      await page.locator(`[data-qz="names"][data-key="${k}"]`).waitFor();
      ok(await page.locator(".qz-btn").count() === 0, `${tag} ${k}: no Check or Next button on the names`);
      if (n > 1) {
        await page.locator(".qz-pill").nth(LETTER_ROW.indexOf(names[1][0])).click(); // the second one first is out of order
        ok(await page.locator(".qz-pill.is-wrong").count() === 1 && await page.locator('[data-qz="names"]').count() === 1, `${tag} ${k}: a name out of order shows as wrong`);
        await page.waitForTimeout(1000);
      }
      for (const nm of names) await page.locator(".qz-pill").nth(LETTER_ROW.indexOf(nm[0])).click();
    }
    // 3. the piano opens right away
    await page.locator(`[data-qz="piano"][data-key="${k}"]`).waitFor({ timeout: 2000 });
    ok(await page.locator('[data-qz="piano"]').getAttribute("data-played") === "", `${tag} ${k}: nothing on the piano is marked before a press`);
    const seven = scaleByName(k).notes.slice(0, 7);
    const wrongPc = (PC[seven[0]] + 1) % 12 === PC[seven[1]] % 12 ? (PC[seven[0]] + 3) % 12 : (PC[seven[0]] + 1) % 12;
    await pressKey(page, wrongPc);
    ok(await page.locator('[data-qz="piano"]').getAttribute("data-played") === "" && await page.locator('[data-qz="feedback"]').innerText().then((t) => t.includes("Try again")), `${tag} ${k}: a wrong first key does not advance`);
    await page.waitForTimeout(1000);
    for (let i = 0; i < 7; i++) {
      if (i === 6 && k === "G") { // the white F is wrong, the black F sharp is right
        await pressKey(page, 5);
        ok((await page.locator('[data-qz="piano"]').getAttribute("data-played")).split(" ").length === 6, "G: the white F is wrong and does not advance");
        await page.waitForTimeout(1000);
        await shot(page, "circle-piano-G-ipad");
      }
      await pressKey(page, PC[seven[i]] % 12);
      if (i === 3 && ["C", "G", "F#", "C#", "Gb", "Cb"].includes(k)) await shot(page, "circle-piano-" + k.replace("#", "sharp") + "-ipad");
      ok((await page.locator('[data-qz="piano"]').getAttribute("data-played")).split(" ").filter(Boolean).length === i + 1, `${tag} ${k}: note ${i + 1} of 7 counted`);
    }
    ok(await page.locator('[data-qz="piano"]').getAttribute("data-played") === seven.join(" "), `${tag} ${k}: the notes are spelled the key's own way, ${seven.join(" ")}`);
    ok(await page.locator('[data-qz="feedback"]').innerText().then((t) => t.includes("All seven right")), `${tag} ${k}: the seventh right note shows as right`);
    await page.locator('[data-qz="piano"]').waitFor({ state: "detached", timeout: 4000 });
  }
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
    if (step + 1 === SHARP_KEYS.length) {
      await playSide(page, SHARP_KEYS, "sharp", "sharp side");
      ok((await fresh(page)).length === 0, "nothing is logged after the sharp side: circle_fill_complete waits for the very end");
    }
    if (step + 1 === FILL_ORDER.length) await playSide(page, FLAT_KEYS, "flat", "flat side");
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
