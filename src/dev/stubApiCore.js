// A pretend sign in service, for development and tests only. It answers the
// same addresses as music-practice-api (see src/auth/api.js) from a list kept
// in memory. It never talks to the real service, sends no text message and
// saves nothing. It runs in two places:
//   - in the browser tab, when the dev server is used (src/dev/stubApi.js)
//   - as a small local server for the browser tests (scripts/stub-api-server.mjs)
// It is not part of the production build.

const b64u = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const rand = (n) => b64u(globalThis.crypto.getRandomValues(new Uint8Array(n)));
const hex = (n) => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");

export const STUB_CODE = "123456"; // the only 6-digit code the pretend service accepts
const DAYS3 = 72 * 60 * 60 * 1000;

export const DEFAULT_PEOPLE = [
  { name: "Lara", instrument: "keys", enrolled: true },
  { name: "Julia", instrument: "guitar", enrolled: true },
  { name: "Bernardo", instrument: "bass", enrolled: true },
  { name: "Hadassah", instrument: "keys", enrolled: false, invite: true },
  { name: "Nicole", instrument: "guitar", role: "teacher", enrolled: true },
];

/* people: [{ name, instrument, role?, enrolled?, invite?, phone? }]
   rpId: the host name passkeys are made for ("localhost" in tests). */
export function createStub({ people = DEFAULT_PEOPLE, rpId = "localhost" } = {}) {
  const st = { rows: [], nextId: 1, tokens: new Set(), writes: [], texts: 0 };

  const addRow = (p) => {
    const row = {
      id: st.nextId++, name: p.name, instrument: p.instrument || "guitar", role: p.role || "student",
      phone: p.phone || "(555) 010-" + String(1000 + st.nextId).slice(-4), active: true,
      credentials: p.enrolled ? [rand(16)] : [], codeOk: false,
      invite_token: p.invite ? hex(16) : null, invite_expires_at: p.invite ? new Date(Date.now() + DAYS3).toISOString() : null,
    };
    st.rows.push(row);
    return row;
  };
  const reset = (list) => { st.rows = []; st.nextId = 1; st.tokens = new Set(); st.writes = []; st.texts = 0; (list || people).forEach(addRow); };
  reset(people);

  const active = () => st.rows.filter((r) => r.active);
  const byId = (id) => active().find((r) => String(r.id) === String(id));
  const byToken = (t) => active().find((r) => r.invite_token === t && Date.parse(r.invite_expires_at) > Date.now());
  const ok = (body = {}) => ({ status: 200, body });
  const fail = (status, error) => ({ status, body: { error } });
  const text = (row) => { st.texts += 1; row.codeOk = false; };

  const creationOptions = (row) => ({
    public_key_credential_creation_options: {
      rp: { id: rpId, name: "Harmony and Theory (pretend)" },
      user: { id: b64u(new TextEncoder().encode("stub-user-" + row.id)), name: row.name, displayName: row.name },
      challenge: rand(32),
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
      excludeCredentials: [], timeout: 60000,
    },
  });
  const verify = (row, body) => {
    if (body && body.code) {
      if (body.code !== STUB_CODE) return fail(400, "That code is not right. Check the text message and try again.");
      row.codeOk = true;
    } else if (!row.codeOk) return fail(400, "Enter the code from the text message first.");
    return ok(creationOptions(row));
  };
  const register = (row, body) => {
    let cred = null;
    try { cred = JSON.parse(body.public_key_credential); } catch (e) { return fail(400, "The passkey was not understood."); }
    if (!cred || !cred.rawId) return fail(400, "The passkey was not understood.");
    row.credentials.push(cred.rawId);
    row.invite_token = null; row.invite_expires_at = null;
    return ok({ ok: true });
  };

  /* One request. req = { method, path, body (already parsed, or undefined), headers (lower case names) } */
  function handle({ method, path, body, headers = {} }) {
    const parts = path.split("?")[0].split("/").filter(Boolean);
    const teacher = () => st.tokens.has(headers["x-teacher-token"]);
    if (method !== "GET") st.writes.push(method + " " + path);

    if (method === "GET" && path === "/roster") {
      return ok({ students: active().filter((r) => r.role === "student").map((r) => ({ id: r.id, name: r.name, instrument: r.instrument, enrolled: r.credentials.length > 0 })) });
    }

    // Teacher-present setup: these two need no teacher header, as on the real service.
    if (parts[0] === "students" && method === "POST" && (parts[2] === "verify" || parts[2] === "passkey")) {
      const row = byId(parts[1]);
      if (!row) return fail(404, "That student was not found.");
      return parts[2] === "verify" ? verify(row, body) : register(row, body);
    }

    if (parts[0] === "students") {
      if (!teacher()) return fail(401, "Teacher sign-in required");
      if (method === "GET" && parts.length === 1) {
        return ok({ students: active().map((r) => ({
          id: r.id, name: r.name, instrument: r.instrument, role: r.role, phone: r.phone, enrolled: r.credentials.length > 0,
          invite_token: r.invite_token, invite_expires_at: r.invite_expires_at,
        })) });
      }
      if (method === "POST" && parts.length === 1) {
        const name = String((body && body.name) || "").trim();
        if (!name) return fail(400, "A name is needed.");
        if (active().some((r) => r.name.toLowerCase() === name.toLowerCase())) return fail(409, "That name is already on the list.");
        const row = addRow({ name, instrument: body.instrument, role: body.role, phone: body.phone, invite: body.mode === "invite" });
        if (body.mode !== "invite") text(row);
        return ok({ student: { id: row.id, name: row.name }, invite_token: row.invite_token, invite_expires_at: row.invite_expires_at });
      }
      const row = byId(parts[1]);
      if (!row) return fail(404, "That student was not found.");
      if (method === "POST" && parts[2] === "resend") { text(row); return ok({ ok: true }); }
      if (method === "POST" && parts[2] === "invite") {
        row.invite_token = hex(16); row.invite_expires_at = new Date(Date.now() + DAYS3).toISOString();
        return ok({ invite_token: row.invite_token, invite_expires_at: row.invite_expires_at });
      }
      if (method === "POST" && parts[2] === "remove") { row.active = false; return ok({ ok: true }); }
    }

    if (parts[0] === "invite" && parts[1]) {
      const row = byToken(parts[1]);
      if (!row) return fail(404, "This link has expired. Ask your teacher for a new one.");
      if (method === "GET" && parts.length === 2) return ok({ name: row.name });
      if (method === "POST" && parts[2] === "send") { text(row); return ok({ ok: true }); }
      if (method === "POST" && parts[2] === "verify") return verify(row, body);
      if (method === "POST" && parts[2] === "passkey") return register(row, body);
    }

    if (method === "POST" && parts[0] === "auth" && parts[1] === "passkey") {
      const who = body && body.role === "teacher"
        ? active().filter((r) => r.role === "teacher")
        : active().filter((r) => r.role === "student" && String(r.id) === String(body && body.student_id));
      if (!who.length) return fail(404, "That student was not found.");
      const creds = who.flatMap((r) => r.credentials);
      if (parts[2] === "start") {
        return ok({ public_key_credential_request_options: {
          challenge: rand(32), rpId, timeout: 60000, userVerification: "preferred",
          allowCredentials: creds.map((id) => ({ type: "public-key", id })),
        } });
      }
      let cred = null;
      try { cred = JSON.parse(body.public_key_credential); } catch (e) { return fail(400, "The passkey was not understood."); }
      if (!cred || !creds.includes(cred.rawId)) return fail(401, "That passkey is not for this person.");
      if (body.role === "teacher") { const t = rand(24); st.tokens.add(t); return ok({ ok: true, teacher_token: t }); }
      return ok({ ok: true });
    }

    return fail(404, "Not found");
  }

  // Test helpers. Not addresses of the real service.
  const admin = {
    reset,
    state: () => ({ texts: st.texts, writes: [...st.writes], rows: active().map((r) => ({ id: r.id, name: r.name, role: r.role, instrument: r.instrument, enrolled: r.credentials.length > 0, invite_token: r.invite_token })) }),
    enroll: (name, credentialId) => { const r = active().find((x) => x.name === name); if (r) r.credentials = [credentialId]; return !!r; },
    expireTeacher: () => { st.tokens = new Set(); },
    firstCredential: (name) => { const r = active().find((x) => x.name === name); return r ? r.credentials[0] : null; },
  };
  return { handle, admin };
}
