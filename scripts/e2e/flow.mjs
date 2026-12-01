// The flow of the real app, driven in a real browser against the PRODUCTION
// build and the pretend sign in service. Needs: scripts/stub-api-server.mjs
// running, and the test build served (see scripts/e2e/run-all.sh).
// Run: node scripts/e2e/flow.mjs
import { chromium, newPage, givePasskey, signIn, toMenu, openItem, backToMenu, logLines, api, APP, tally, shot } from "./lib.mjs";
import { studentMenu, TEACHER_GROUPS } from "../../src/immersive/menuItems.js";

const { ok, done } = tally();
const browser = await chromium.launch();
const labels = (page) => page.locator(".imo-hud .imo-btn").allTextContents();
const view = (page) => page.locator(".imo-root").getAttribute("data-view");
const hash = (page) => page.evaluate(() => location.hash);
const PEOPLE = [["Lara", "keys", "Keys"], ["Julia", "guitar", "Guitar"], ["Bernardo", "bass", "Bass"]];

/* 1. Not signed in */
{
  await api("/__reset", {});
  const page = await newPage(browser, "ipad");
  await page.goto(APP);
  await page.waitForSelector(".hy-who");
  ok(await page.locator("video").count() === 0, "not signed in: no film is on the page");
  ok(await page.locator(".imo-root").count() === 0, "not signed in: no menu is on the page");
  ok(await page.title() === "Harmony and Theory", "the page title is Harmony and Theory");
  ok(await page.locator(".hy-view").evaluate((i) => i.complete && i.naturalWidth > 0 && i.src.endsWith("immersive/outside.jpg")), "the entry picture is outside.jpg and it loaded");
  const asked = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => /\.mp4/.test(n)));
  ok(asked.length === 0, "not signed in: no film was requested, found " + asked.join());
  ok((await page.locator(".hy-who").allTextContents()).join() === "LLara,JJulia,BBernardo,HHadassah", "the names are the real roster, in order");
  // a student who is not set up yet
  await page.locator(".hy-who", { hasText: "Hadassah" }).click();
  ok(await page.getByText("Hadassah isn't set up on this iPad yet. Ask your teacher.").isVisible(), "the not set up message shows");
  ok(await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).count() === 0, "and there is no sign in button for that student");
  await page.getByRole("button", { name: "Back" }).click();
  // a person with no passkey on this device: the error shows, nothing else changes
  await page.locator(".hy-who", { hasText: "Lara" }).click();
  await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  await page.waitForFunction(() => document.querySelector('[data-hy="status"]').textContent.length > 0);
  ok((await page.locator('[data-hy="status"]').textContent()) === "Cancelled or no passkey for this student on this iPad.", "a failed Face ID shows today's message");
  ok(await page.evaluate(() => localStorage.getItem("mp_session")) === null, "a failed sign in saves no session");
  // deep link without a session: sign in first
  await page.goto(APP + "#songbook");
  await page.reload();
  await page.waitForSelector(".hy-who");
  ok(await page.locator(".imo-root").count() === 0 && await page.locator(".hs-root").count() === 0, "#songbook with no session shows sign in, not the Songbook");
  // a made up session is not enough to see a teacher screen's data, and a broken one is ignored
  await page.evaluate(() => localStorage.setItem("mp_session", JSON.stringify({ name: "Lara" })));
  await page.reload();
  await page.waitForSelector(".hy-who");
  ok(await page.locator(".imo-root").count() === 0, "a session with no instrument (old kind) is not accepted");
  page.problems.splice(0, page.problems.length, ...page.problems.filter((p) => !/401|404/.test(p)));
  ok(page.problems.length === 0, "no errors: " + page.problems.join(" | "));
  await page.context().close();
}

/* 2. Each student: first visit, returning visit, menu, corners, sign out */
for (const [name, instrument, word] of PEOPLE) {
  await api("/__reset", {});
  const page = await newPage(browser, "ipad");
  await givePasskey(page, name);
  await page.goto(APP);
  await signIn(page, name);
  await page.waitForSelector(".hy-opt");
  ok(await page.locator("video").count() === 0, `${name}: no film while choosing a learning style`);
  ok(await page.getByRole("button", { name: "Back" }).count() === 0, `${name}: the first style choice has no Back`);
  await page.locator(".hy-opt", { hasText: "Hands-On" }).click();
  ok(await view(page) === "film", `${name}: the films start after the style choice`);
  ok((await page.locator(".imo-video").evaluateAll((v) => v.map((x) => x.src.split("/").pop()))).join() === "arrival.mp4,to-piano.mp4", `${name}: the films are the house films`);
  await toMenu(page);
  ok((await labels(page)).join("|") === studentMenu(instrument).map((i) => i.label).join("|"), `${name}: the menu is exactly today's ${instrument} menu`);
  ok((await page.locator('[data-hy="who"]').innerText()).replace(/\s+/g, " ") === `${name} ${word} Hands-On`, `${name}: the menu shows the real name, instrument and style`);
  const corner = await page.locator(".imo-quiet").evaluateAll((b) => b.map((x) => ({ t: x.textContent, r: x.getBoundingClientRect() })).sort((a, c) => a.r.left - c.r.left)
    .map((x) => `${x.t}@${x.r.left < innerWidth / 2 ? "left" : "right"}${x.r.bottom > innerHeight - 80 ? "-bottom" : ""}`));
  ok(corner.join("|") === "Sign out@left-bottom|Change Learning Style@right-bottom", `${name}: corners are Sign out (bottom left) and Change Learning Style (bottom right), got ${corner.join("|")}`);
  ok(await page.getByText(/Preview as|Replay opening/).count() === 0, `${name}: no preview controls`);
  ok(await page.evaluate((n) => localStorage.getItem("style_" + n), name) === "kinesthetic", `${name}: style saved under style_${name}`);
  const sess = await page.evaluate(() => JSON.parse(localStorage.getItem("mp_session")));
  ok(sess.name === name && sess.instrument === instrument && typeof sess.at === "number" && Object.keys(sess).length === 3, `${name}: mp_session has today's shape`);
  await shot(page, `menu-${instrument}-ipad`);

  // an activity, then back: the films do not play again
  await openItem(page, "Look Up a Key");
  await backToMenu(page);
  ok(await view(page) === "menu" && await page.locator(".imo-video").evaluateAll((v) => v.every((x) => x.paused || x.ended)), `${name}: back to the menu, no film replays`);

  // Change Learning Style: Back keeps it, a choice changes it, no films
  await page.getByRole("button", { name: "Change Learning Style" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Change Learning Style" }).click();
  await page.locator(".hy-opt", { hasText: "Take the quiz" }).click();
  for (let i = 0; i < 4; i++) { await page.locator(".hy-opt").nth(2).click(); }
  await page.waitForSelector(".hy-opt", { state: "detached" });
  ok(await view(page) === "menu", `${name}: after changing style, straight back to the menu`);
  ok((await page.locator('[data-hy="who"]').innerText()).includes("Listening"), `${name}: the quiz picked Listening and the menu shows it`);

  // returning visit: no sign in, films, menu
  await page.reload();
  await page.waitForSelector(".imo-root");
  ok(await page.locator(".hy-who").count() === 0 && await view(page) === "film", `${name}: returning visit skips sign in and plays the films`);
  await toMenu(page);
  ok((await labels(page)).length === studentMenu(instrument).length, `${name}: returning visit reaches the menu`);

  // returning on #songbook: straight in, no films
  await page.goto(APP + "#songbook");
  await page.reload();
  await page.waitForSelector(".hs-songbook");
  ok(await page.locator("video").count() === 0, `${name}: #songbook opens the Songbook with no film on the page`);
  ok(await hash(page) === "#songbook", `${name}: the address stays #songbook`);
  await backToMenu(page);
  ok(await hash(page) === "" && await page.locator(".imo-still").count() === 1, `${name}: back to the menu over the still picture, address cleared`);

  // sign out
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForSelector(".hy-who");
  ok(await page.evaluate(() => localStorage.getItem("mp_session")) === null && await page.locator(".imo-root").count() === 0, `${name}: Sign out clears the session and shows sign in`);

  const log = (await logLines(page)).map((l) => l.student + ":" + l.type + (l.style ? ":" + l.style : ""));
  ok(log.join() === `${name}:login,${name}:style_set:kinesthetic,${name}:quiz_complete:auditory`, `${name}: c5Log lines are today's, got ${log.join()}`);

  // #songbook parked while signed out: after sign in straight to the Songbook, no films, no style screen
  await page.goto(APP + "#songbook");
  await page.reload();
  await signIn(page, name);
  await page.waitForSelector(".hs-songbook");
  ok(await page.locator("video").count() === 0, `${name}: #songbook after sign in goes straight to the Songbook, no films`);
  ok(page.problems.length === 0, `${name}: no errors: ` + page.problems.join(" | "));
  await page.context().close();
}

/* 3. Teacher */
{
  await api("/__reset", {});
  const page = await newPage(browser, "ipad");
  await givePasskey(page, "Nicole");
  await page.goto(APP);
  await signIn(page, "teacher");
  await page.waitForSelector(".imo-root");
  ok(await page.locator(".hy-opt").count() === 0 && await view(page) === "film", "teacher: no style screen, films start");
  await toMenu(page);
  for (let g = 0; g < 3; g++) {
    const want = [...TEACHER_GROUPS[g].items.map((i) => i.label), "Next: " + TEACHER_GROUPS[(g + 1) % 3].title];
    ok((await labels(page)).join("|") === want.join("|"), `teacher: group ${g + 1} shows ${want.join(", ")}`);
    await shot(page, `menu-teacher-group${g + 1}-ipad`);
    await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click();
    await page.waitForTimeout(250);
  }
  ok((await page.locator(".imo-quiet").allTextContents()).join("|") === "Sign out", "teacher: the only corner button is Sign out");
  ok((await page.locator('[data-hy="who"]').innerText()).replace(/\s+/g, " ") === "Teacher Teacher Mode", "teacher: the menu says Teacher");
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem("mp_session")).name) === "__teacher__", "teacher: mp_session is the teacher");
  ok(await page.evaluate(() => !!sessionStorage.getItem("mp_ttok") && !localStorage.getItem("mp_ttok")), "teacher: the token is kept for this tab only, as today");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForSelector(".hy-who");
  ok(await page.evaluate(() => !sessionStorage.getItem("mp_ttok")), "teacher: Sign out clears the teacher token");
  ok((await logLines(page)).length === 0, "teacher: sign in writes no log line, as today");
  ok(page.problems.length === 0, "teacher: no errors: " + page.problems.join(" | "));
  await page.context().close();
}

/* 4. A removed student does not stay signed in */
{
  await api("/__reset", {});
  const page = await newPage(browser, "ipad");
  await page.goto(APP);
  await page.evaluate(() => { localStorage.setItem("mp_session", JSON.stringify({ name: "Gone", instrument: "keys", at: 1 })); localStorage.setItem("style_Gone", "visual"); });
  await page.reload();
  await page.waitForSelector(".hy-who");
  ok(await page.evaluate(() => localStorage.getItem("mp_session")) === null, "a remembered student who is no longer on the roster is signed out");
  await page.context().close();
}

await browser.close();
process.exit(done("flow") ? 1 : 0);
