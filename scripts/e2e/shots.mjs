// Takes a picture of every screen at every size, and checks each one as it
// goes: nothing wider or taller than the page, no long dash or banned mark in
// the words on screen, every picture loaded, buttons at least 44 high on the
// new screens, and no errors. Pictures go to the folder named in SHOTS.
// Run: SHOTS=/some/folder node scripts/e2e/shots.mjs
import { chromium, newPage, givePasskey, signIn, toMenu, openItem, backToMenu, api, APP, tally, shot, SIZES } from "./lib.mjs";

const { ok, done } = tally();
const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const ONLY = process.env.ONLY_SIZES ? process.env.ONLY_SIZES.split(",") : ["desk", "ipad", "phoneWide", "phone", "bars300", "port"];

async function look(page, name, size, { ownScreen = true } = {}) {
  await shot(page, `${name}-${size}`);
  const r = await page.evaluate((own) => {
    const out = [];
    const de = document.documentElement;
    if (de.scrollWidth > innerWidth + 1 || de.scrollHeight > innerHeight + 1) out.push(`the page is bigger than the screen (${de.scrollWidth}x${de.scrollHeight})`);
    const vis = (e) => { const s = getComputedStyle(e); if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
    const shown = [...document.querySelectorAll(".hy-root, .hy-update, .imo-hud.is-on, .imo-extras.is-on, .imo-note.is-on, .hs-students, .hy-lock")].filter(vis);
    const text = shown.map((e) => e.innerText).join("\n");
    if (/[—–]/.test(text)) out.push("a long dash is on screen");
    if (/[✓✗←→\u{1F393}\u{1F3B5}\u{1F3AE}\u{2B55}\u{1F590}\u{1F50D}\u{1F1E7}\u{1F3AF}\u{1F3BC}\u{2728}\u{2699}\u{1F441}\u{1F938}\u{1F442}\u{1F937}]/u.test(text)) out.push("an old picture mark is on screen");
    for (const img of document.images) if (vis(img) && (!img.complete || img.naturalWidth === 0)) out.push("a picture did not load: " + img.src.split("/").pop());
    if (own) {
      for (const root of shown) for (const b of root.querySelectorAll("button, a.hy-btn, input")) {
        if (!vis(b)) continue;
        const q = b.getBoundingClientRect();
        if (q.height < 43.5) out.push(`"${(b.textContent || b.placeholder || b.type).trim().slice(0, 24)}" is ${Math.round(q.height)} high`);
        if (q.left < -0.5 || q.right > innerWidth + 0.5) out.push(`"${b.textContent.trim().slice(0, 24)}" is off the side of the screen`);
        if (b.tagName === "INPUT" && parseFloat(getComputedStyle(b).fontSize) < 16) out.push("a text field is under 16px");
      }
      const serif = [...document.querySelectorAll(".hy-root *, .hy-update *, .imo-hud *, .imo-quiet, .imo-who *")].find((e) => vis(e) && /serif/.test(getComputedStyle(e).fontFamily.replace(/sans-serif/g, "")));
      if (serif) out.push("serif lettering: " + getComputedStyle(serif).fontFamily);
    }
    return out;
  }, ownScreen);
  ok(r.length === 0, `${name} at ${SIZES[size][0]}x${SIZES[size][1]}: ${r.join("; ")}`);
}

for (const size of ONLY) {
  const portrait = SIZES[size][0] < SIZES[size][1];
  await api("/__reset", {});

  /* signed out, the invite link, a student's first visit */
  let page = await newPage(browser, size, { permissions: ["microphone"] });
  await givePasskey(page, "Lara");
  await page.goto(APP);
  await page.locator(".hy-who").first().waitFor();
  await look(page, "01-signin", size);
  await page.locator(".hy-who", { hasText: "Hadassah" }).click();
  await look(page, "02-signin-not-set-up", size);
  await page.getByRole("button", { name: "Back" }).click();
  await page.locator(".hy-who", { hasText: "Julia" }).click();
  await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  await page.waitForFunction(() => document.querySelector('[data-hy="status"]').textContent.length > 0);
  await look(page, "03-signin-error", size);
  page.problems.length = 0; // the refused sign in above is on purpose
  await page.getByRole("button", { name: "Back" }).click();
  await page.locator(".hy-who", { hasText: "Lara" }).click();
  await look(page, "04-signin-face-id", size);
  await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  await page.waitForSelector(".hy-opt");
  await look(page, "05-style", size);
  await page.locator(".hy-opt", { hasText: "Take the quiz" }).click();
  await look(page, "06-style-quiz", size);
  for (let i = 0; i < 4; i++) await page.locator(".hy-opt").first().click();
  await page.waitForSelector(".imo-root");
  await page.waitForFunction(() => { const v = document.querySelector(".imo-video"); return v && v.currentTime > 1; });
  await shot(page, `07-film-${size}`);
  await toMenu(page);
  await look(page, "08-menu-keys", size);
  await page.getByRole("button", { name: "Change Learning Style" }).click();
  await look(page, "09-style-change", size);
  await page.getByRole("button", { name: "Back" }).click();

  /* activities over the piano: the sideways card when the phone is upright */
  for (const [label, file] of [["Start Practice", "10-practice"], ["Fill in the Circle", "11-fill"], ["Circle Games", "12-games"], ["Look Up a Key", "13-lookup"], ["Notas em Português", "14-notas"]]) {
    await openItem(page, label);
    if (portrait) ok(await page.getByText("Turn your screen sideways to play").isVisible(), `${label} upright: the Turn your screen sideways card shows`);
    await look(page, file, size, { ownScreen: false });
    await backToMenu(page);
  }
  for (const [label, file] of [["Keyboard Studio", "15-keyboard"], ["Songbook", "16-songbook"]]) {
    await openItem(page, label);
    await look(page, file, size, { ownScreen: false });
    await backToMenu(page);
  }
  ok(page.problems.length === 0, `${size} keys student: no errors: ` + page.problems.join(" | "));
  await page.context().close();

  /* the invite link */
  const token = (await api("/__state")).rows.find((r) => r.name === "Hadassah").invite_token;
  page = await newPage(browser, size);
  await page.goto(APP + "#/invite/" + token);
  await page.locator('[data-hy="invite-hi"]').waitFor();
  await look(page, "20-invite-hi", size);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByText("Code sent for Hadassah").waitFor();
  await look(page, "21-invite-code", size);
  await page.getByLabel("6-digit code").pressSequentially("123456");
  await page.getByRole("button", { name: "Verify & set up passkey" }).click();
  await page.locator('[data-hy="enroll-done"]').waitFor();
  await look(page, "22-invite-done", size);
  ok(page.problems.length === 0, `${size} invite: no errors: ` + page.problems.join(" | "));
  await page.context().close();

  /* guitar and bass tools */
  for (const [name, items] of [["Julia", [["Chord Diagrams", "30-chords"], ["Tuner", "31-tuner"]]], ["Bernardo", [["Bass Fretboard", "32-bass"]]]]) {
    page = await newPage(browser, size, { permissions: ["microphone"] });
    await givePasskey(page, name);
    await page.goto(APP);
    await page.evaluate((n) => localStorage.setItem("style_" + n, "auditory"), name);
    await signIn(page, name);
    await toMenu(page);
    await look(page, name === "Julia" ? "33-menu-guitar" : "34-menu-bass", size);
    for (const [label, file] of items) { await openItem(page, label); await page.waitForTimeout(600); await look(page, file, size, { ownScreen: false }); await backToMenu(page); }
    ok(page.problems.length === 0, `${size} ${name}: no errors: ` + page.problems.join(" | "));
    await page.context().close();
  }

  /* the teacher */
  page = await newPage(browser, size, { permissions: ["microphone"] });
  await page.clock.install();
  await givePasskey(page, "Nicole");
  await page.goto(APP);
  await signIn(page, "teacher");
  await toMenu(page);
  await look(page, "40-menu-teacher-1", size);
  await openItem(page, "Preview This Key");
  await look(page, "41-preview-key", size, { ownScreen: false });
  await backToMenu(page);
  await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(300);
  await look(page, "42-menu-teacher-2", size);
  await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(300);
  await look(page, "43-menu-teacher-3", size);
  for (const [label, file] of [["Cut Capo Studio", "44-cutcapo"], ["Open Voicings Studio", "45-openvoicings"], ["Rich Voicings Piano Studio", "46-richvoicings"]]) {
    await openItem(page, label); await look(page, file, size, { ownScreen: false }); await backToMenu(page);
  }
  await openItem(page, "View Students");
  await page.locator('[data-hy="student"]').first().waitFor();
  await look(page, "50-students", size);
  await page.locator('[data-hy="student"][data-name="Julia"]').getByRole("button", { name: "Remove Julia" }).click();
  await look(page, "51-students-confirm", size);
  await page.locator('[data-hy="student"][data-name="Lara"]').getByRole("button", { name: "New link for Lara" }).click();
  await page.locator('[data-hy="link"]').waitFor();
  await look(page, "52-students-link", size);
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Add Student" }).click();
  await page.getByLabel("Name").fill("Tomas");
  await page.getByLabel("Parent's mobile number").fill("8135550199");
  await look(page, "53-students-add", size);
  await page.getByRole("button", { name: "I'm holding their device. Text the code now" }).click();
  await page.getByText("Code sent for Tomas").waitFor();
  await look(page, "54-students-setup-here", size);
  await page.getByRole("button", { name: "Finish later" }).click();
  await page.locator('[data-hy="student"]').first().waitFor();
  await page.clock.fastForward(16 * 60 * 1000);
  await page.locator(".hy-lock").waitFor();
  await look(page, "60-lock", size);
  await page.locator(".hy-lock").click();
  await look(page, "61-lock-face-id", size);
  ok(page.problems.length === 0, `${size} teacher: no errors: ` + page.problems.join(" | "));
  await page.context().close();
}

/* reduced motion: the menu fades in, and a pick is a plain fade (no rush) */
{
  await api("/__reset", {});
  const page = await newPage(browser, "ipad", { reducedMotion: "reduce" });
  await page.goto(APP);
  await page.evaluate(() => { localStorage.setItem("mp_session", JSON.stringify({ name: "Lara", instrument: "keys", at: 1 })); localStorage.setItem("style_Lara", "visual"); });
  await page.reload();
  await toMenu(page);
  const anim = await page.locator(".imo-hud .imo-slot").first().evaluate((e) => getComputedStyle(e).animationName);
  await page.locator(".imo-hud .imo-btn", { hasText: "Look Up a Key" }).click();
  const rush = await page.evaluate(() => getComputedStyle(document.querySelector(".imo-rush")).display);
  await page.waitForSelector('.imo-root[data-view="seated"]', { timeout: 3000 });
  ok(rush === "none" && (anim === "none" || anim === "imo-fade"), `reduced motion: no rush into the button (the rush layer is ${rush}), menu animation is ${anim}`);
  await page.context().close();
}

await browser.close();
process.exit(done("screens") ? 1 : 0);
