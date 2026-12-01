// Shared helpers for the browser tests. They drive a real (headless) Chromium.
//
// No package is added to the project for this. The tests use a Playwright that
// is already on this computer: set PLAYWRIGHT_DIR to its folder, or leave it
// unset to use the newest copy in the npx cache whose browser is already downloaded.
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync, statSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// A copy is usable only if the Chromium it wants is already downloaded.
function hasBrowser(dir) {
  try {
    const list = JSON.parse(readFileSync(join(dir, "..", "playwright-core", "browsers.json"), "utf8")).browsers;
    const rev = list.find((b) => b.name === "chromium-headless-shell" || b.name === "chromium").revision;
    const cache = join(homedir(), "Library", "Caches", "ms-playwright");
    return existsSync(join(cache, "chromium_headless_shell-" + rev)) || existsSync(join(cache, "chromium-" + rev));
  } catch (e) { return false; }
}
function findPlaywright() {
  if (process.env.PLAYWRIGHT_DIR) return process.env.PLAYWRIGHT_DIR;
  const cache = join(homedir(), ".npm", "_npx");
  const found = existsSync(cache)
    ? readdirSync(cache).map((d) => join(cache, d, "node_modules", "playwright")).filter((p) => existsSync(join(p, "package.json")) && hasBrowser(p))
    : [];
  found.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (!found.length) throw new Error("No usable Playwright found. Set PLAYWRIGHT_DIR to a folder that holds the playwright package.");
  return found[0];
}
const require = createRequire(import.meta.url);
export const { chromium } = require(findPlaywright());

export const SIZES = {
  desk: [1600, 900, 1], ipad: [1194, 834, 1], phoneWide: [874, 402, 2], phone: [844, 390, 2],
  bars300: [874, 300, 2], bars340: [844, 340, 2], port: [390, 844, 2],
};

export const SHOTS = process.env.SHOTS || "";
export async function shot(page, name) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, name + ".png") });
}

// Collects what must stay empty: page errors, console errors, failed requests.
export function watch(page, { allowFail = () => false } = {}) {
  const problems = [];
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !allowFail((m.location() || {}).url || "")) problems.push("console: " + m.text() + " @ " + ((m.location() || {}).url || "")); });
  page.on("requestfailed", (r) => { if (!allowFail(r.url())) problems.push("requestfailed: " + r.url() + " " + (r.failure() ? r.failure().errorText : "")); });
  page.on("response", (r) => { if (r.status() >= 400 && !allowFail(r.url())) problems.push("http " + r.status() + ": " + r.url()); });
  return problems;
}

export function tally() {
  let checks = 0, fails = 0;
  const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log("FAIL:", msg); } else if (process.env.VERBOSE) console.log("ok:", msg); return !!cond; };
  const done = (label) => { console.log(`\n${label}: ${checks} checks, ${fails} failed`); return fails; };
  return { ok, done };
}

/* ---------- the app under test ---------- */
import { generateKeyPairSync, randomBytes } from "node:crypto";

export const APP = process.env.APP_URL || "http://localhost:4181/Music-Practice/";
export const API = process.env.STUB_URL || "http://127.0.0.1:8799";

export const api = async (path, body) => {
  const res = await fetch(API + path, body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return res.json();
};

// The address of the real sign in service. The tests fail loudly if the page ever asks for it.
const REAL_API = "music-practice-api.musicpractice.workers.dev";

/* A new browser page at one size, with:
   - a pretend Face ID (a virtual passkey device), so real passkey code runs
   - the set list service cut off (the Songbook then uses what is on the device)
   - a guard that records any request to the real sign in service */
export async function newPage(browser, size, opts = {}) {
  const [w, h, d] = SIZES[size];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, hasTouch: w < 1000, ...opts });
  await ctx.route("**://ltc-api.farfromtimnah.workers.dev/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.problems = watch(page, { allowFail: (u) => u.includes("ltc-api.farfromtimnah.workers.dev") });
  page.on("request", (r) => { if (r.url().includes(REAL_API)) page.problems.push("REAL API CALLED: " + r.method() + " " + r.url()); });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: {
    protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true,
  } });
  page.cdp = cdp; page.authenticatorId = authenticatorId;
  return page;
}

// Gives this page's pretend Face ID a passkey for one person, and tells the pretend service about it.
export async function givePasskey(page, name) {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const id = randomBytes(16);
  await page.cdp.send("WebAuthn.addCredential", { authenticatorId: page.authenticatorId, credential: {
    credentialId: id.toString("base64"), isResidentCredential: true, rpId: "localhost",
    privateKey: privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"), userHandle: randomBytes(8).toString("base64"), signCount: 0,
  } });
  const r = await api("/__enroll", { name, credentialId: id.toString("base64url") });
  if (!r.ok) throw new Error("No such person in the pretend service: " + name);
}

// Run the films quickly to their end, then wait for the menu.
export async function toMenu(page, { natural = false } = {}) {
  if (!natural) {
    await page.waitForFunction(() => { const v = document.querySelectorAll(".imo-video"); return v.length === 2 && v[0].currentTime > 0.15 && v[1].readyState >= 3; }, null, { timeout: 20000 });
    await page.evaluate(() => { const a = document.querySelectorAll(".imo-video")[0]; a.currentTime = a.duration - 0.4; });
    await page.waitForFunction(() => { const b = document.querySelectorAll(".imo-video")[1]; return b && b.currentTime > 0.4; }, null, { timeout: 20000 });
    await page.evaluate(() => { const b = document.querySelectorAll(".imo-video")[1]; b.currentTime = b.duration - 0.4; });
  }
  await page.waitForSelector('.imo-root[data-view="menu"]', { timeout: 40000 });
  await page.waitForTimeout(750);
}

export async function signIn(page, name) {
  if (name === "teacher") await page.getByRole("button", { name: "Teacher: Face ID / Touch ID" }).click();
  else {
    await page.locator(".hy-who", { hasText: name }).click();
    await page.getByRole("button", { name: "Sign in with Face ID / Touch ID" }).click();
  }
}

export async function openItem(page, label) {
  await page.locator(".imo-hud .imo-btn", { hasText: label }).first().click();
  await page.waitForSelector('.imo-root[data-view="seated"]', { timeout: 15000 });
  await page.waitForTimeout(700);
}
export async function backToMenu(page) {
  await page.getByRole("button", { name: "Back to menu" }).first().click();
  await page.waitForSelector('.imo-root[data-view="menu"]');
  await page.waitForTimeout(500);
}
export const logLines = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("c5Log") || "[]"));
