// The teacher's View Students and Add Student, and the parent invite link,
// in the real app against the pretend sign in service. No text is ever sent:
// the pretend service only counts the texts it would have sent.
// Run: node scripts/e2e/students.mjs
import { chromium, newPage, givePasskey, signIn, toMenu, openItem, backToMenu, api, APP, tally, shot, SIZES } from "./lib.mjs";

const { ok, done } = tally();
const browser = await chromium.launch();
const state = () => api("/__state");
const row = (page, name) => page.locator(`[data-hy="student"][data-name="${name}"]`);

/* ---------- teacher ---------- */
await api("/__reset", {});
const page = await newPage(browser, "ipad", { permissions: ["clipboard-read", "clipboard-write"] });
let dialogs = 0;
page.on("dialog", (d) => { dialogs++; d.dismiss(); });
await givePasskey(page, "Nicole");
await page.goto(APP);
await signIn(page, "teacher");
await toMenu(page);
await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(250);
await page.locator(".imo-hud .imo-btn", { hasText: "Next:" }).click(); await page.waitForTimeout(250);
await openItem(page, "View Students");
await row(page, "Lara").waitFor();
ok(await page.locator(".hs-title").innerText() === "View Students", "the sheet is titled View Students");
ok(await page.locator('[data-hy="student"]').count() === 5, "all five people on the list show (four students and the teacher row)");
ok((await row(page, "Bernardo").locator(".hy-row-who span").innerText()).match(/^Bass · \(555\) 010-\d{4} · passkey set$/) !== null, "a row shows instrument, the phone on file and the passkey state");
ok((await row(page, "Hadassah").locator(".hy-row-who span").innerText()).endsWith("not set up yet"), "a student with no passkey says not set up yet");
ok((await row(page, "Hadassah").locator("button").allTextContents()).join("|") === "Link|Setup here|Remove", "Hadassah has a live link, Setup here and Remove");
ok((await row(page, "Lara").locator("button").allTextContents()).join("|") === "New link|Remove", "Lara has New link and Remove");
ok((await row(page, "Nicole").locator("button").allTextContents()).join("|") === "New link" && (await row(page, "Nicole").innerText()).includes("Teacher"), "the teacher row cannot be removed");
await shot(page, "students-list-ipad");

// new link, copy, open in Messages
await row(page, "Lara").getByRole("button", { name: "New link for Lara" }).click();
await page.locator('[data-hy="link"]').waitFor();
const link = await page.locator('[data-hy="link"]').innerText();
ok(/^http:\/\/localhost:\d+\/Music-Practice\/#\/invite\/[0-9a-f]{32}$/.test(link), "a new invite link is made: " + link);
ok(await page.getByText("Invite link for Lara").isVisible(), "it is headed Invite link for Lara");
await page.getByRole("button", { name: "Copy link" }).click();
await page.getByRole("button", { name: "Copied" }).waitFor();
const clip = await page.evaluate(() => navigator.clipboard.readText());
ok(clip === link, "Copy link copies the link and the button says Copied, clipboard holds: " + clip);
const sms = decodeURIComponent(await page.getByRole("link", { name: "Open in Messages" }).getAttribute("href"));
ok(sms === `sms:?&body=Hi! Open this on Lara's own device to set up sign-in for Harmony and Theory: ${link}`, "the text message says Harmony and Theory: " + sms);
ok(/Expires .+ \(72 hours\)\. Anyone with the link can start setup for Lara only/.test(await page.locator(".hy-wrap").innerText()), "the expiry note shows");
await shot(page, "students-invite-ipad");
await page.getByRole("button", { name: "Done" }).click();
ok((await row(page, "Lara").locator("button").allTextContents())[0] === "Link", "back on the list, Lara's button now says Link");
ok((await state()).texts === 0, "making and copying a link sends no text");

// remove with confirm, no browser pop up
await row(page, "Julia").getByRole("button", { name: "Remove Julia" }).click();
ok(await row(page, "Julia").count() === 1 && await row(page, "Julia").getByRole("button", { name: "Confirm: remove Julia" }).isVisible(), "Remove asks for Confirm first, in the page");
ok(dialogs === 0, "no browser pop up was used");
await row(page, "Julia").getByRole("button", { name: "Confirm: remove Julia" }).click();
await row(page, "Julia").waitFor({ state: "detached" });
ok(!(await state()).rows.some((r) => r.name === "Julia"), "Confirm removes the student");

// Add Student: labels, the phone format, both ways to finish
await page.getByRole("button", { name: "Add Student" }).click();
ok(await page.locator(".hs-title").innerText() === "Add Student" && await page.getByRole("button", { name: "Cancel" }).isVisible(), "Add Student has its title and Cancel");
ok(await page.getByRole("button", { name: "Create invite link" }).isDisabled(), "Create invite link waits for a name and a number");
await page.getByLabel("Name").fill("<b>Zoë O'Neil</b>");
await page.getByRole("button", { name: "Bass" }).click();
ok(await page.getByRole("button", { name: "Bass" }).getAttribute("aria-pressed") === "true", "the chosen instrument is marked");
await page.getByLabel("Parent's mobile number").pressSequentially("8135550123");
ok(await page.getByLabel("Parent's mobile number").inputValue() === "(813) 555-0123", "the phone number is formatted as it is typed");
ok(await page.locator(".hy-input").evaluateAll((els) => els.every((e) => parseFloat(getComputedStyle(e).fontSize) >= 16)), "text fields are at least 16px");
await shot(page, "students-add-ipad");
await page.getByRole("button", { name: "Create invite link" }).click();
await page.locator('[data-hy="link"]').waitFor();
ok(await page.getByText("Invite link for <b>Zoë O'Neil</b>").isVisible() && await page.locator(".hy-wrap b").count() === 0, "a name with markup in it is shown as plain text");
ok((await state()).texts === 0, "Create invite link sends no text");
await page.getByRole("button", { name: "Done" }).click();

await page.getByRole("button", { name: "Add Student" }).click();
await page.getByLabel("Name").fill("Tomas");
await page.getByLabel("Parent's mobile number").fill("8135550199");
await page.getByRole("button", { name: "I'm holding their device. Text the code now" }).click();
await page.getByText("Code sent for Tomas").waitFor();
ok((await state()).texts === 1, "holding their device: one code is asked for (pretend service)");
await page.getByLabel("6-digit code").fill("000000");
await page.getByRole("button", { name: "Verify & set up passkey" }).click();
await page.getByText("That code is not right").waitFor();
await page.getByLabel("6-digit code").fill("123456");
await page.getByRole("button", { name: "Verify & set up passkey" }).click();
await page.locator('[data-hy="enroll-done"]').waitFor();
ok((await page.locator('[data-hy="enroll-done"]').innerText()).trim() === "Tomas is set up", "the passkey is saved and Tomas is set up");
await page.getByRole("button", { name: "Done" }).click();
await row(page, "Tomas").getByText(/passkey set$/).waitFor({ timeout: 5000 }); // the list reads the service again
ok((await row(page, "Tomas").locator(".hy-row-who span").innerText()).endsWith("passkey set"), "the list shows Tomas with a passkey");

// Setup here for a student already on the list
await row(page, "Hadassah").getByRole("button", { name: "Setup here for Hadassah" }).click();
await page.getByText("Code sent for Hadassah").waitFor();
ok((await state()).texts === 2, "Setup here asks for a code");
await page.getByRole("button", { name: "Send a new code" }).click();
await page.getByText("New code sent.").waitFor();
await page.getByRole("button", { name: "Finish later" }).click();
await row(page, "Hadassah").waitFor();

// the sheet's own Sign out, and an expired teacher sign in
ok(await page.getByText("This device").isVisible(), "the This device note is on the Students screen");
await api("/__expire-teacher", {});
await backToMenu(page);
await openItem(page, "View Students");
await page.locator('[data-hy="expired"]').waitFor();
ok((await page.locator('[data-hy="expired"]').innerText()) === "Your teacher sign-in expired. Go back and sign in again with Face ID / Touch ID.", "an expired teacher sign in shows today's message");
ok(await page.locator('[data-hy="student"]').count() === 0, "and no student data shows");
await shot(page, "students-expired-ipad");
await page.locator(".hy-sect").getByRole("button", { name: "Sign out" }).click();
await page.waitForSelector(".hy-who");
ok(await page.evaluate(() => localStorage.getItem("mp_session")) === null, "Sign out on the Students screen signs the teacher out");
const expected401 = page.problems.filter((p) => !/401/.test(p) && !/That code|400/.test(p));
ok(expected401.length === 0, "teacher: no errors beyond the two refused requests the test made on purpose: " + expected401.join(" | "));
await page.context().close();

/* ---------- the parent's invite link, on a phone held upright and on its side ---------- */
for (const size of ["port", "phone"]) {
  await api("/__reset", {});
  const token = (await state()).rows.find((r) => r.name === "Hadassah").invite_token;
  const p = await newPage(browser, size);
  await p.goto(APP + "#/invite/" + token);
  await p.locator('[data-hy="invite-hi"]').waitFor();
  ok(await p.locator('[data-hy="invite-hi"]').innerText() === "Hi, Hadassah", `${size}: the invite page greets the student, with no sign in`);
  ok(await p.locator(".hy-brand").innerText() === "Harmony and Theory" && !(await p.locator("body").innerText()).includes("Circle of Fifths"), `${size}: it says Harmony and Theory`);
  ok(await p.locator(".imo-root").count() === 0 && await p.locator("video").count() === 0, `${size}: no menu and no film on the invite page`);
  ok((await state()).texts === 0, `${size}: opening the link sends no text`);
  await shot(p, "invite-hi-" + size);
  await p.getByRole("button", { name: "Send code" }).click();
  await p.getByText("Code sent for Hadassah").waitFor();
  ok((await state()).texts === 1, `${size}: Send code asks the pretend service for one code`);
  await shot(p, "invite-code-" + size);
  const fits = await p.evaluate(() => { const r = document.querySelector(".hy-panel").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; });
  ok(fits, `${size}: the code panel is inside the screen`);
  await p.getByLabel("6-digit code").pressSequentially("1a2b3 4-56");
  ok(await p.getByLabel("6-digit code").inputValue() === "123456", `${size}: the code field keeps digits only`);
  await p.getByRole("button", { name: "Verify & set up passkey" }).click();
  await p.locator('[data-hy="enroll-done"]').waitFor();
  ok((await p.locator(".hy-note").innerText()) === "Hadassah can now open the app on this device, tap their name, and sign in with Face ID / Touch ID / passcode.", `${size}: the done message is today's`);
  await shot(p, "invite-done-" + size);
  await p.getByRole("button", { name: "Done" }).click();
  await p.locator(".hy-who", { hasText: "Hadassah" }).waitFor();
  ok(await p.evaluate(() => location.hash) === "", `${size}: Done goes to sign in and clears the address`);
  // the passkey just made on this device signs in
  await p.locator(".hy-who", { hasText: "Hadassah" }).click();
  await p.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  await p.waitForSelector(".hy-opt");
  ok(true, `${size}: the new passkey signs Hadassah in, and the learning style screen follows`);
  ok(p.problems.length === 0, `${size}: no errors: ` + p.problems.join(" | "));
  await p.context().close();
}

/* a link that is not valid, and a link while someone is signed in */
{
  await api("/__reset", {});
  const p = await newPage(browser, "ipad");
  await p.goto(APP + "#/invite/" + "0".repeat(32));
  await p.getByRole("button", { name: "Go to the app" }).waitFor();
  ok((await p.locator(".hy-err").first().innerText()) === "This link has expired. Ask your teacher for a new one.", "a dead link shows the service's message and a way to the app");
  await p.getByRole("button", { name: "Go to the app" }).click();
  await p.waitForSelector(".hy-who");
  await p.goto(APP + "#/invite/not-a-token");
  await p.reload();
  await p.waitForSelector(".hy-who");
  ok(await p.locator('[data-hy="invite-hi"]').count() === 0, "an address that is not a token is ignored");
  await p.context().close();
}

await browser.close();
process.exit(done("students and invite") ? 1 : 0);
