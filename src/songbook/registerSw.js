// Registers the service worker. It keeps the app shell and the song library
// on the device so the Songbook works with no connection. Production only.
//
// New versions: the page itself is fetched from the network first, so a new
// version is found on the next launch. A new service worker then waits. The
// app shows a "New version ready" card (src/harmony/UpdateCard.jsx) and only
// the Update button swaps it in. Nothing here reloads the page by itself.
let waiting = null;          // the new service worker, once it has finished installing
let asked = false;           // true once the person pressed Update
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn(!!waiting));

/** Calls fn(true) when a new version is ready. Returns a function that stops listening. */
export function onUpdateReady(fn) {
  listeners.add(fn);
  fn(!!waiting);
  return () => listeners.delete(fn);
}

/** The Update button. Swaps in the new version, then reloads once it is in charge. */
export function applyUpdate() {
  if (!waiting) return;
  asked = true;
  waiting.postMessage({ type: "SKIP_WAITING" });
}

function watch(reg) {
  const ready = (sw) => {
    // "Waiting" only means an update when a version is already in charge of
    // this page. On a first visit there is nothing to update from.
    if (!sw || !navigator.serviceWorker.controller) return;
    waiting = sw;
    tell();
  };
  const follow = (sw) => {
    if (!sw) return;
    if (sw.state === "installed") { ready(sw); return; }
    sw.addEventListener("statechange", () => { if (sw.state === "installed") ready(sw); });
  };
  // A new version can be in any of three places by the time this runs: already
  // waiting, part way through installing (the browser starts that as the page
  // opens, before this code is listening), or not found yet.
  if (reg.waiting) ready(reg.waiting);
  follow(reg.installing);
  reg.addEventListener("updatefound", () => follow(reg.installing));
}

if (typeof navigator !== "undefined" && "serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js")
      .then(watch)
      .catch(() => { /* no service worker here: the app still runs, only offline use is lost */ });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Reload only for an update the person asked for.
    if (asked) { asked = false; window.location.reload(); }
  });
}
