// A local pretend sign in service for the browser tests. It answers the same
// addresses as music-practice-api, from memory (src/dev/stubApiCore.js).
// Nothing here reaches the real service and no text message is ever sent.
// Run: node scripts/stub-api-server.mjs [port]   (default 8799)
// Extra addresses, for tests only: GET /__state, POST /__reset, POST /__enroll, POST /__expire-teacher
import { createServer } from "node:http";
import { createStub } from "../src/dev/stubApiCore.js";

export function startStubServer(port = 8799) {
  const stub = createStub({ rpId: "localhost" });
  const server = createServer(async (req, res) => {
    const cors = {
      "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,X-Teacher-PIN,X-Teacher-Token", "Cache-Control": "no-store",
    };
    if (req.method === "OPTIONS") { res.writeHead(204, cors); res.end(); return; }
    let raw = "";
    for await (const chunk of req) raw += chunk;
    let body;
    if (raw) { try { body = JSON.parse(raw); } catch (e) { res.writeHead(400, cors); res.end('{"error":"Bad request"}'); return; } }
    const send = (status, data) => { res.writeHead(status, { ...cors, "Content-Type": "application/json" }); res.end(JSON.stringify(data)); };
    if (req.url === "/__state") return send(200, stub.admin.state());
    if (req.url === "/__reset") { stub.admin.reset(body && body.people); return send(200, { ok: true }); }
    if (req.url === "/__enroll") return send(200, { ok: stub.admin.enroll(body.name, body.credentialId) });
    if (req.url === "/__expire-teacher") { stub.admin.expireTeacher(); return send(200, { ok: true }); }
    const out = stub.handle({ method: req.method, path: req.url, body, headers: req.headers });
    send(out.status, out.body);
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv[2]) || 8799;
  await startStubServer(port);
  console.log(`Pretend sign in service on http://127.0.0.1:${port}`);
}
