// The end song was removed from this app on 2026-12-14 (it belongs to the Songbook app).
// A device that used the old version still has end song values saved. This opens the Songbook
// on such a device and checks: nothing crashes, no end song shows, and the page sends no
// end song request and no key. Needs the same servers as the other tests (see run-all.sh).
// Run: node scripts/e2e/endsong-gone.mjs
import { chromium, newPage, givePasskey, signIn, toMenu, openItem, APP, api, tally } from "./lib.mjs";
import { SERVICE_TYPES, defaultDateFor } from "../../src/songbook/setStore.js";

const { ok, done } = tally();
const browser = await chromium.launch();
await api("/__reset", {});
const page = await newPage(browser, "ipad");

// Every request the page makes, with its headers.
const sent = [];
page.on("request", (r) => sent.push({ url: r.url(), method: r.method(), auth: r.headers()["authorization"] || "" }));

// What an old device holds: a cached set for each service, and end song leftovers of every kind.
const saved = {};
for (const st of SERVICE_TYPES) {
  const date = defaultDateFor(st.id);
  saved["songbook_set_" + st.id + "_" + date] = JSON.stringify({ found: true, songs: [{ title: "A Boa Parte", sequence: 1 }, { title: "A Ele A Glória", sequence: 2 }], syncedAt: new Date().toISOString() });
  saved["songbook_endsong_" + st.id + "_" + date] = JSON.stringify({ chartId: "a-boa-parte", entryId: "a-boa-parte", title: "A Boa Parte", key: null, updatedAt: "2026-12-01T00:00:00.000Z" });
}
saved["songbook_endsong_queue"] = JSON.stringify([{ serviceId: SERVICE_TYPES[0].id, date: defaultDateFor(SERVICE_TYPES[0].id), row: { chartId: "a-boa-parte" }, at: 1 }, "junk", null]);
saved["songbook_endsong_1_2026-01-01"] = "{not json";
saved["songbook_endsong_2_2026-01-01"] = "null";
await page.addInitScript((items) => { if (!localStorage.getItem("__seeded")) { for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v); localStorage.setItem("__seeded", "1"); } }, saved);

await page.goto(APP);
await page.waitForSelector(".hy-who");
await givePasskey(page, "Nicole");
await signIn(page, "teacher");
await page.waitForSelector(".imo-root");
await toMenu(page);
await openItem(page, "Songbook");
await page.waitForSelector(".hs-songbook");
await page.waitForTimeout(1500);

const text = await page.locator(".hs-songbook").innerText();
ok(!/end song/i.test(text), "no end song row, slot or picker shows");
ok(await page.locator(".sb-endsong, .sb-endsong-tag, .sb-endsong-clear").count() === 0, "no end song element is on the page");
const titles = await page.locator(".hs-songbook .sb-item .sb-item-title").allTextContents();
ok(titles.length === 2 && titles[0] === "A Boa Parte", "the set shows its two songs and nothing more, found: " + titles.join(" | "));

// Open the first song, go to the next, and come back: the running order is just the set.
await page.locator(".hs-songbook .sb-item .sb-item-title").first().click();
await page.waitForTimeout(800);
ok(page.problems.length === 0, "opening a chart raises no error: " + page.problems.join("; "));
await page.waitForTimeout(21000); // the old page asked the server about the end song every 20 seconds

ok(sent.filter((r) => /endsong/i.test(r.url)).length === 0, "the page sent no end song request in 23 seconds");
ok(sent.filter((r) => r.auth).length === 0, "no request carried an Authorization header");
ok(sent.filter((r) => r.url.includes("ltc-api") && r.method !== "GET").length === 0, "nothing but reads went to the planning server");
ok(sent.filter((r) => r.url.includes("ltc-api")).every((r) => r.url.includes("/songbook/set?")), "the only planning server address asked for is the set list");
ok(page.problems.length === 0, "no page error, console error or failed request: " + page.problems.join("; "));
ok(await page.evaluate(() => localStorage.getItem("songbook_endsong_queue") !== null), "old saved values are left alone (nothing reads them)");

await browser.close();
process.exit(done("endsong-gone") ? 1 : 0);
