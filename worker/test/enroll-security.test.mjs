// Run: node worker/test/enroll-security.test.mjs   (Node 22.15 or newer, nothing to install)
// Drives the real Worker and the real client helpers (src/auth/api.js). D1 is node's own SQLite with
// the real migrations, and "stytch" is a pretend package. Nothing leaves this computer.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";

const CODE = "123456";
const fake = `export default { Client: class {
  otps = {
    sms: { loginOrCreate: async ({ phone_number }) => ({ user_id: "user-" + phone_number, phone_id: "phone-" + phone_number }) },
    authenticate: async ({ code }) => { if (code !== "${CODE}") { const e = new Error(); e.status_code = 401; e.error_message = "Wrong code"; throw e; } },
  };
  webauthn = {
    registerStart: async () => ({ public_key_credential_creation_options: JSON.stringify({ challenge: "YQ", user: { id: "YQ" } }) }),
    register: async ({ public_key_credential }) => ({ webauthn_registration_id: "reg-" + JSON.parse(public_key_credential).id }),
    authenticateStart: async () => ({ public_key_credential_request_options: JSON.stringify({ challenge: "YQ" }) }),
    // Like the real service: a session comes back only when one is asked for.
    authenticate: async (a) => { globalThis.lastAuth = a; const c = JSON.parse(a.public_key_credential);
      return { user_id: c.user, webauthn_registration_id: c.reg, ...(a.session_duration_minutes ? { session_token: "stytch-session", session_jwt: "stytch-jwt" } : {}) }; },
  };
} };`;
registerHooks({
  resolve: (spec, ctx, next) => (spec === "stytch" ? { url: "data:text/javascript," + encodeURIComponent(fake), shortCircuit: true } : next(spec, ctx)),
});
const { default: worker } = await import("../src/index.js");

let sql, env;
const fresh = () => {
  sql = new DatabaseSync(":memory:");
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) sql.exec(readFileSync(new URL(f, dir), "utf8"));
  const DB = {
    prepare(q) {
      let args = [];
      const stmt = {
        bind(...a) { args = a; return stmt; },
        first: async () => sql.prepare(q).get(...args) ?? null,
        all: async () => ({ results: sql.prepare(q).all(...args) }),
        run: async () => sql.prepare(q).run(...args),
      };
      return stmt;
    },
  };
  env = { DB, STYTCH_SECRET: "test-secret", STYTCH_PROJECT_ID: "test" };
  // Made up people, each with a code already sent. 1 is the teacher.
  const add = sql.prepare(`INSERT INTO students (id, name, instrument, phone, role, stytch_user_id, otp_method_id, invite_token, invite_expires_at)
    VALUES (?, ?, 'keys', ?, ?, ?, ?, ?, ?)`);
  const later = new Date(Date.now() + 3600e3).toISOString();
  [["Test Teacher", "teacher"], ["Ana Sample", "student"], ["Beto Sample", "student"]].forEach(([name, role], i) =>
    add.run(i + 1, name, `+1555010000${i}`, role, `user-${i}`, `phone-${i}`, String(i + 1).repeat(32), later));
};

const req = async (method, path, body, headers = {}) => {
  const res = await worker.fetch(new Request("https://test.invalid" + path, {
    method, headers: { Origin: "http://localhost:5173", ...headers }, body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  return { status: res.status, body: await res.json() };
};
const rateRows = () => sql.prepare("SELECT COUNT(*) AS n FROM rate_limits").get().n;
const passkeys = (id) => sql.prepare("SELECT passkey_ids FROM students WHERE id = ?").get(id).passkey_ids;
const teacherToken = async () => {
  const { createHmac } = await import("node:crypto");
  const exp = Date.now() + 3600e3;
  return `1.${exp}.${createHmac("sha256", env.STYTCH_SECRET).update(`teacher.1.${exp}`).digest("hex")}`;
};
const attack = (path, extra = {}) => req("POST", path + "/passkey", { public_key_credential: JSON.stringify({ id: "attacker" }), ...extra });
// What a stranger can do after someone else's code was accepted.
const assertShutOut = async (path, id, extra) => {
  const v = await req("POST", path + "/verify", extra || {});
  assert.notEqual(v.status, 200, `stranger got a challenge from ${path}/verify`);
  assert.equal(v.body.public_key_credential_creation_options, undefined);
  const p = await attack(path, extra);
  assert.notEqual(p.status, 200, `stranger enrolled a passkey through ${path}/passkey`);
  assert.equal(passkeys(id), null);
};

// The real client, pointed at the real Worker.
const store = new Map();
globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
globalThis.window = { PublicKeyCredential: 1 };
let dismiss = false;
const buf = new Uint8Array([1]).buffer;
Object.defineProperty(globalThis, "navigator", { value: { credentials: { create: async () => {
  if (dismiss) throw Object.assign(new Error(), { name: "NotAllowedError" });
  return { id: "owner", rawId: buf, type: "public-key", response: { clientDataJSON: buf, attestationObject: buf } };
} } } });
globalThis.fetch = async (url, o) => {
  const u = new URL(url);
  const r = await req(o.method, u.pathname, o.body && JSON.parse(o.body), o.headers);
  return { ok: r.status < 300, status: r.status, json: async () => r.body };
};
const clientSrc = readFileSync(new URL("../../src/auth/api.js", import.meta.url), "utf8").replace("import.meta.env.VITE_API_URL", '"http://worker.invalid"');
const api = await import("data:text/javascript," + encodeURIComponent(clientSrc));

let passed = 0, failed = 0;
const t = async (name, fn) => {
  fresh(); dismiss = false;
  try { await fn(); passed++; console.log("ok   " + name); }
  catch (e) { failed++; console.log("FAIL " + name + " :: " + e.message.split("\n")[0]); }
};

const INVITE2 = "/invite/" + "2".repeat(32), INVITE3 = "/invite/" + "3".repeat(32);
for (const [label, path, id] of [["student", "/students/2", 2], ["teacher", "/students/1", 1], ["invite", INVITE2, 2]]) {
  await t(`${label} row: after the owner's code, a stranger gets no challenge and enrolls nothing`, async () => {
    const owner = path.startsWith("/students") ? { "X-Teacher-Token": await teacherToken() } : {};
    assert.equal((await req("POST", path + "/verify", { code: CODE }, owner)).status, 200);
    await assertShutOut(path, id);
    await assertShutOut(path, id, { enroll_token: "0".repeat(64) });
    await assertShutOut(path, id, { enroll_token: { toString: 1 } });
  });
}
await t("one child's proof does not work on another child's row", async () => {
  const a = await req("POST", INVITE2 + "/verify", { code: CODE });
  assert.equal(a.status, 200);
  assert.equal((await req("POST", INVITE3 + "/verify", { code: CODE })).status, 200);
  await assertShutOut(INVITE3, 3, { enroll_token: a.body.enroll_token });
  await assertShutOut("/students/3", 3, { enroll_token: a.body.enroll_token });
});
await t("the proof is spent by a new code and by a finished setup, and expires", async () => {
  const path = INVITE2;
  const first = (await req("POST", path + "/verify", { code: CODE })).body.enroll_token;
  assert.equal(typeof first, "string");
  sql.prepare("UPDATE students SET verified_at = ? WHERE id = 2").run(new Date(Date.now() - 11 * 60e3).toISOString());
  await assertShutOut(path, 2, { enroll_token: first });
  await req("POST", "/students/2/resend", {}, { "X-Teacher-Token": await teacherToken() });
  await new Promise((r) => setTimeout(r, 5)); // the proof is signed over the acceptance time, to the millisecond
  const second = (await req("POST", path + "/verify", { code: CODE })).body.enroll_token;
  await assertShutOut(path, 2, { enroll_token: first });
  assert.equal((await attack(path, { enroll_token: second })).status, 200);
  assert.notEqual((await attack(path, { enroll_token: second })).status, 200);
});
await t("code guesses stop after 5: on an invite link, and for the teacher by row number", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await req("POST", INVITE2 + "/verify", { code: "000000" })).status, 400);
  assert.equal((await req("POST", INVITE2 + "/verify", { code: CODE })).status, 429);
  const h = { "X-Teacher-Token": await teacherToken() };
  for (let i = 0; i < 5; i++) assert.equal((await req("POST", "/students/3/verify", { code: "000000" }, h)).status, 400);
  assert.equal((await req("POST", "/students/3/verify", { code: CODE }, h)).status, 429);
});
await t("a stranger who knows a row number can guess no code there: 401 even with the right code, nothing written", async () => {
  for (const id of [1, 2, 3]) {
    assert.equal((await req("POST", `/students/${id}/verify`, { code: CODE })).status, 401);
    assert.equal((await req("POST", `/students/${id}/verify`, { code: "000000" })).status, 401);
    assert.equal((await req("POST", `/students/${id}/passkey`, { public_key_credential: "{\"id\":\"attacker\"}" })).status, 401);
    assert.equal((await req("POST", `/students/${id}/verify`, { code: CODE }, { "X-Teacher-Token": "1.9999999999999.00" })).status, 401);
  }
  assert.equal(rateRows(), 0, "a stranger made the database write");
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM students WHERE verified_at IS NOT NULL OR otp_method_id IS NULL").get().n, 0, "a stranger used up a code");
});
await t("strangers hammering a row number do not lock out the signed in teacher", async () => {
  for (let i = 0; i < 6; i++) await req("POST", "/students/2/verify", { code: "000000" });
  api.setTeacherToken(await teacherToken());
  await api.registerPasskey(2, await api.verifyCode(2, CODE));
  assert.equal(passkeys(2), "reg-owner");
});
await t("a signed in teacher may get the challenge again and finish", async () => {
  assert.equal((await req("POST", INVITE2 + "/verify", { code: CODE })).status, 200); // the parent, on the invite link
  const h = { "X-Teacher-Token": await teacherToken() };
  assert.equal((await req("POST", "/students/2/verify", {}, h)).status, 200);
  assert.equal((await req("POST", "/students/2/passkey", { public_key_credential: "{\"id\":\"t\"}" }, h)).status, 200);
});
await t("a teacher alone cannot skip the code", async () => {
  const h = { "X-Teacher-Token": await teacherToken() };
  assert.notEqual((await req("POST", "/students/2/verify", {}, h)).status, 200);
  assert.notEqual((await req("POST", "/students/2/passkey", { public_key_credential: "{\"id\":\"t\"}" }, h)).status, 200);
});

// The real screens' three flows, through the client helpers.
for (const [label, verify, register, teacher] of [
  ["teacher present setup", (c) => api.verifyCode(2, c), (o) => api.registerPasskey(2, o), true],
  ["invite link", (c) => api.inviteVerify("2".repeat(32), c), (o) => api.inviteRegister("2".repeat(32), o), false],
]) {
  await t(`${label}: code then passkey works`, async () => {
    store.clear(); api.clearTeacherPin();
    if (teacher) api.setTeacherToken(await teacherToken());
    await register(await verify(CODE));
    assert.equal(passkeys(2), "reg-owner");
  });
  await t(`${label}: dismissed passkey sheet, then retry, works`, async () => {
    store.clear(); api.clearTeacherPin(); // an invite retry must not depend on a teacher sign in
    if (teacher) api.setTeacherToken(await teacherToken());
    dismiss = true;
    await assert.rejects(register(await verify(CODE)));
    dismiss = false;
    await register(await verify());
    assert.equal(passkeys(2), "reg-owner");
  });
}

// ---- sign in: no Stytch session is made or handed out ----
const enrolled = () => sql.prepare("UPDATE students SET passkey_ids = 'reg-' || id").run();
const signIn = (body, user, reg) => req("POST", "/auth/passkey", { ...body, public_key_credential: JSON.stringify({ user, reg }) });
await t("student sign in works and returns no Stytch session and no teacher token", async () => {
  enrolled();
  const r = await signIn({ student_id: 2 }, "user-1", "reg-2");
  assert.equal(r.status, 200);
  assert.equal(r.body.authenticated, true);
  assert.equal(globalThis.lastAuth.session_duration_minutes, undefined, "the Worker asked Stytch to start a session");
  assert.equal(JSON.stringify(r.body).includes("stytch-"), false, "a Stytch session reached the browser");
  assert.equal(r.body.session_token, undefined); assert.equal(r.body.teacher_token, undefined);
});
await t("teacher sign in works, returns the teacher token and no Stytch session", async () => {
  enrolled();
  const r = await signIn({ role: "teacher" }, "user-0", "reg-1");
  assert.equal(r.status, 200);
  assert.equal(globalThis.lastAuth.session_duration_minutes, undefined);
  assert.equal(r.body.session_token, undefined);
  assert.equal(JSON.stringify(r.body).includes("stytch-"), false);
  assert.equal((await req("GET", "/students", undefined, { "X-Teacher-Token": r.body.teacher_token })).status, 200);
});
await t("a student passkey never signs in as teacher or as another family's child", async () => {
  enrolled();
  assert.equal((await signIn({ role: "teacher" }, "user-1", "reg-2")).status, 401);   // a student's passkey
  assert.equal((await signIn({ role: "teacher" }, "user-0", "reg-2")).status, 401);   // right account, a passkey not on the teacher row
  assert.equal((await signIn({ student_id: 3 }, "user-1", "reg-2")).status, 401);     // another family's child
  assert.equal((await signIn({ student_id: 1 }, "user-1", "reg-2")).status, 401);     // the teacher row picked as a "student"
  assert.equal((await req("POST", "/auth/passkey/start", { student_id: 2 })).status, 200);
});
await t("every teacher address refuses a stranger and a forged or expired token", async () => {
  const { createHmac } = await import("node:crypto");
  const sign = (secret, id, exp) => `${id}.${exp}.${createHmac("sha256", secret).update(`teacher.${id}.${exp}`).digest("hex")}`;
  const soon = Date.now() + 3600e3;
  sql.prepare("UPDATE students SET active = 0 WHERE id = 3").run();
  const bad = [undefined, "", "1.2.3", sign("other-secret", 1, soon), sign(env.STYTCH_SECRET, 1, Date.now() - 1000),
    sign(env.STYTCH_SECRET, 2, soon) /* a student row */, sign(env.STYTCH_SECRET, 3, soon) /* a removed row */,
    `1.${soon}.${createHmac("sha256", env.STYTCH_SECRET).update(`enroll.1.${soon}`).digest("hex")}` /* a proof used as a token */];
  const calls = [["GET", "/students"], ["POST", "/students"], ["POST", "/students/2/resend"], ["POST", "/students/2/invite"],
    ["POST", "/students/2/remove"], ["POST", "/students/2/verify"], ["POST", "/students/2/passkey"]];
  for (const tok of bad) for (const [m, path] of calls) {
    const r = await req(m, path, m === "POST" ? { name: "X", instrument: "keys", phone: "5550100009", code: CODE } : undefined, tok === undefined ? {} : { "X-Teacher-Token": tok, "X-Teacher-PIN": "9999" });
    assert.equal(r.status, 401, `${m} ${path} let in token ${String(tok).slice(0, 12)}`);
  }
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM students").get().n, 3);
  assert.equal(sql.prepare("SELECT active FROM students WHERE id = 2").get().active, 1);
});
await t("oversize and non object bodies are refused before any work", async () => {
  const big = await worker.fetch(new Request("https://test.invalid/auth/passkey/start", { method: "POST", headers: { Origin: "http://localhost:5173" }, body: JSON.stringify({ student_id: 2, pad: "x".repeat(40000) }) }), env);
  assert.equal(big.status, 413);
  const chunked = new ReadableStream({ start(c) { for (let i = 0; i < 40; i++) c.enqueue(new TextEncoder().encode(" ".repeat(1024))); c.enqueue(new TextEncoder().encode("{}")); c.close(); } });
  assert.equal((await worker.fetch(new Request("https://test.invalid/auth/passkey/start", { method: "POST", headers: { Origin: "http://localhost:5173" }, body: chunked, duplex: "half" }), env)).status, 413);
  for (const body of [null, 5, "x", [1]]) assert.equal((await req("POST", "/auth/passkey/start", body)).status, 400);
  assert.equal((await req("POST", INVITE2 + "/verify", null)).status, 400);
});
await t("public answers carry no phone, no invite token and no sign in ids", async () => {
  enrolled();
  for (const r of [await req("GET", "/roster"), await req("GET", INVITE2), await req("POST", INVITE2 + "/verify", { code: CODE }), await signIn({ student_id: 2 }, "user-1", "reg-2")]) {
    assert.ok(r.status === 200, "status " + r.status);
    const text = JSON.stringify(r.body);
    for (const leak of ["+1555", "phone", "invite_token", "2".repeat(32), "user-1", "stytch_user_id", "otp_method", "passkey_ids"]) assert.equal(text.includes(leak), false, "leaked " + leak);
  }
  assert.equal((await req("GET", "/roster")).body.students.some((x) => x.name === "Test Teacher"), false);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
