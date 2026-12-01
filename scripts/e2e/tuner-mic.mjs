// The Tuner and the microphone. Counts live microphone tracks.
//   1. While the Tuner is open it holds exactly one microphone track.
//   2. Leaving the Tuner stops every track it started.
//   3. Leaving while the microphone is still starting leaves nothing running.
//   4. Switching the microphone mode never leaves an extra track behind.
// Run: node scripts/e2e/tuner-mic.mjs   (needs the dev server: DEV_URL, default http://localhost:5175/Music-Practice/)
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, tally } from "./lib.mjs";

const DEV = process.env.DEV_URL || "http://localhost:5175/Music-Practice/";
const { ok, done } = tally();

// Every stream the page is given is remembered, so live tracks can be counted.
const COUNTER = () => {
  const streams = [];
  const md = navigator.mediaDevices;
  const real = md.getUserMedia.bind(md);
  window.__micDelay = 0;
  md.getUserMedia = async (c) => {
    window.__micCalls = (window.__micCalls || 0) + 1;
    if (window.__micDelay) await new Promise((r) => setTimeout(r, window.__micDelay));
    const s = await real(c);
    streams.push(s);
    return s;
  };
  window.__liveTracks = () => streams.reduce((n, s) => n + s.getTracks().filter((t) => t.readyState === "live").length, 0);
  window.__streams = () => streams.length;
};

// The test browser's pretend microphone plays this steady low A (110 Hz), so
// the Tuner hears a real string and settles on a capture, as it does on a device.
function toneFile() {
  const rate = 48000, secs = 4, n = rate * secs;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 110 * i) / rate) * 12000), 44 + i * 2);
  const file = join(tmpdir(), "harmony-tuner-test-tone.wav");
  writeFileSync(file, buf);
  return file;
}
const browser = await chromium.launch({ args: [
  "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required",
  "--use-file-for-fake-audio-capture=" + toneFile(),
] });
const open = async (delay = 0, query = "") => {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, permissions: ["microphone"] });
  const page = await ctx.newPage();
  await page.addInitScript(COUNTER);
  if (delay) await page.addInitScript((d) => { window.__micDelay = d; }, delay);
  await page.goto(DEV + "scripts/e2e/tuner-harness.html" + query);
  return page;
};
const live = (page) => page.evaluate(() => window.__liveTracks());

/* 1 and 2 */
{
  const page = await open();
  await page.getByRole("button", { name: /back/i }).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2500); // the Tuner tries its microphone settings, then settles
  ok(await page.locator(".tn-string-btn").count() > 0, "the Tuner is listening (its string buttons show), not on its error screen");
  const whileOpen = await live(page);
  ok(whileOpen === 1, `open: exactly 1 live microphone track, found ${whileOpen} (streams asked for: ${await page.evaluate(() => window.__streams())})`);
  await page.getByRole("button", { name: /back/i }).first().click();
  await page.waitForSelector("#closed");
  await page.waitForTimeout(600);
  const after = await live(page);
  ok(after === 0, `after leaving: 0 live microphone tracks, found ${after}`);
  await page.context().close();
}

/* 3: leave while the microphone is still starting */
{
  const page = await open(900);
  await page.getByRole("button", { name: /back/i }).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(200);
  await page.getByRole("button", { name: /back/i }).first().click();
  await page.waitForSelector("#closed");
  await page.waitForTimeout(3500); // long enough for every slow start to finish and be let go
  const after = await live(page);
  ok(after === 0, `left while starting: 0 live microphone tracks, found ${after}`);
  await page.context().close();
}

/* 4: switch the microphone mode (a teacher control), then leave */
{
  const page = await open(0, "?teacher=1");
  await page.getByRole("button", { name: /back/i }).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2500);
  for (const name of [/Continuous/, /Pause Cycle/, /Continuous/]) {
    await page.locator(".tn-mode-btn", { hasText: name }).click();
    await page.waitForTimeout(2200);
    const n = await live(page);
    ok(n === 1, `after switching mode (${name}): exactly 1 live microphone track, found ${n}`);
  }
  // two quick switches in a row, faster than the microphone can start
  await page.locator(".tn-mode-btn", { hasText: /Pause Cycle/ }).click();
  await page.locator(".tn-mode-btn", { hasText: /Continuous/ }).click();
  await page.waitForTimeout(3000);
  const quick = await live(page);
  ok(quick === 1, `after two quick switches: exactly 1 live microphone track, found ${quick}`);
  await page.getByRole("button", { name: /back/i }).first().click();
  await page.waitForSelector("#closed");
  await page.waitForTimeout(600);
  const after = await live(page);
  ok(after === 0, `after switching mode and leaving: 0 live microphone tracks, found ${after}`);
  await page.context().close();
}

await browser.close();
process.exit(done("tuner microphone") ? 1 : 0);
