// Development only (see src/main.jsx). Puts the pretend sign in service
// between the app and the network, inside this browser tab:
//   - every request to the sign in API is answered here and never leaves the tab
//   - Face ID / Touch ID is pretended too, so every person on the list can sign in
// Add ?live=1 to the address to switch this off and use the real service.
import { API_URL } from "../auth/api.js";
import { createStub, STUB_CODE } from "./stubApiCore.js";

export function installDevStub() {
  if (new URLSearchParams(window.location.search).get("live") === "1") return;
  if (window.__harmonyDevStub) return;
  const stub = createStub({ rpId: window.location.hostname });
  window.__harmonyDevStub = stub.admin;

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (!url.startsWith(API_URL)) return realFetch(input, init);
    const headers = {};
    Object.entries(init.headers || {}).forEach(([k, v]) => { headers[k.toLowerCase()] = v; });
    let body;
    if (init.body) body = JSON.parse(init.body);
    await new Promise((r) => setTimeout(r, 250)); // a short wait, so loading states can be seen
    const res = stub.handle({ method: (init.method || "GET").toUpperCase(), path: url.slice(API_URL.length), body, headers });
    return new Response(JSON.stringify(res.body), { status: res.status, headers: { "Content-Type": "application/json" } });
  };

  // Pretend passkeys. "get" answers with the first passkey the service allows.
  const bytes = (n) => crypto.getRandomValues(new Uint8Array(n)).buffer;
  const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)).buffer;
  const pretend = {
    create: async () => ({ id: "dev", rawId: bytes(16), type: "public-key", response: { clientDataJSON: bytes(8), attestationObject: bytes(8) } }),
    get: async ({ publicKey }) => {
      const allowed = publicKey.allowCredentials || [];
      if (!allowed.length) throw new DOMException("No passkey for this person.", "NotAllowedError");
      const rawId = allowed[0].id instanceof ArrayBuffer ? allowed[0].id : fromB64u(allowed[0].id);
      return { id: "dev", rawId, type: "public-key", response: { clientDataJSON: bytes(8), authenticatorData: bytes(8), signature: bytes(8), userHandle: null } };
    },
  };
  try { Object.defineProperty(navigator, "credentials", { value: pretend, configurable: true }); }
  catch (e) { console.warn("The pretend passkey could not be put in place:", e.message); }
  if (!window.PublicKeyCredential) window.PublicKeyCredential = function PublicKeyCredential() {};

  console.info(`Development: using the pretend sign in service. No real request is sent. The setup code is ${STUB_CODE}. Add ?live=1 for the real service.`);
}
