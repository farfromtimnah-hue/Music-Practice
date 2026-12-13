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

for (const [label, path, id] of [["student", "/students/2", 2], ["teacher", "/students/1", 1], ["invite", "/invite/" + "2".repeat(32), 2]]) {
  await t(`${label} row: after the owner's code, a stranger gets no challenge and enrolls nothing`, async () => {
    assert.equal((await req("POST", path + "/verify", { code: CODE })).status, 200);
    await assertShutOut(path, id);
    await assertShutOut(path, id, { enroll_token: "0".repeat(64) });
    await assertShutOut(path, id, { enroll_token: { toString: 1 } });
  });
}
await t("one child's proof does not work on another child's row", async () => {
  const a = await req("POST", "/students/2/verify", { code: CODE });
  await req("POST", "/students/3/verify", { code: CODE });
  await assertShutOut("/students/3", 3, { enroll_token: a.body.enroll_token });
});
await t("the proof is spent by a new code and by a finished setup, and expires", async () => {
  const path = "/students/2";
  const first = (await req("POST", path + "/verify", { code: CODE })).body.enroll_token;
  sql.prepare("UPDATE students SET verified_at = ? WHERE id = 2").run(new Date(Date.now() - 11 * 60e3).toISOString());
  await assertShutOut(path, 2, { enroll_token: first });
  await req("POST", path + "/resend", {}, { "X-Teacher-Token": await teacherToken() });
  const second = (await req("POST", path + "/verify", { code: CODE })).body.enroll_token;
  await assertShutOut(path, 2, { enroll_token: first });
  assert.equal((await attack(path, { enroll_token: second })).status, 200);
  assert.notEqual((await attack(path, { enroll_token: second })).status, 200);
});
await t("code guesses on /students/:id/verify stop after 5", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await req("POST", "/students/2/verify", { code: "000000" })).status, 400);
  assert.equal((await req("POST", "/students/2/verify", { code: CODE })).status, 429);
});
await t("strangers using up the guesses do not lock out the signed in teacher", async () => {
  for (let i = 0; i < 6; i++) await req("POST", "/students/2/verify", { code: "000000" });
  api.setTeacherToken(await teacherToken());
  await api.registerPasskey(2, await api.verifyCode(2, CODE));
  assert.equal(passkeys(2), "reg-owner");
});
await t("a signed in teacher may get the challenge again and finish", async () => {
  await req("POST", "/students/2/verify", { code: CODE });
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
    api.clearTeacherPin(); // the retry must not depend on a teacher sign in
    dismiss = true;
    await assert.rejects(register(await verify(CODE)));
    dismiss = false;
    await register(await verify());
    assert.equal(passkeys(2), "reg-owner");
  });
}
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
