// Preview only. main.jsx imports this before anything else.
//
// 1. Everything the preview page saves in the browser goes under its own
//    prefix, so no activity opened here can read or change real student data
//    (c5Log, stickers, songbook choices, saved shapes, sessions).
// 2. The preview can ask a server for information, but can never send a
//    change to one.
export const PREVIEW_PREFIX = "harmonyPreview:";

if (typeof Storage !== "undefined" && !Storage.prototype.__harmonyPreview) {
  const proto = Storage.prototype;
  const get = proto.getItem, set = proto.setItem, remove = proto.removeItem;
  proto.getItem = function (k) { return get.call(this, PREVIEW_PREFIX + k); };
  proto.setItem = function (k, v) { return set.call(this, PREVIEW_PREFIX + k, v); };
  proto.removeItem = function (k) { return remove.call(this, PREVIEW_PREFIX + k); };
  proto.clear = function () {
    for (let i = this.length - 1; i >= 0; i--) {
      const k = this.key(i);
      if (k && k.startsWith(PREVIEW_PREFIX)) remove.call(this, k);
    }
  };
  Object.defineProperty(proto, "__harmonyPreview", { value: true });
}

if (typeof window !== "undefined" && window.fetch && !window.fetch.__harmonyPreview) {
  const realFetch = window.fetch.bind(window);
  const guarded = (input, init) => {
    const method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      return Promise.reject(new Error("Saving is turned off in this preview."));
    }
    return realFetch(input, init);
  };
  guarded.__harmonyPreview = true;
  window.fetch = guarded;
}
if (typeof navigator !== "undefined" && navigator.sendBeacon) {
  try { navigator.sendBeacon = () => false; } catch (e) { /* read only in this browser */ }
}

// Logging callback for every activity: it does nothing.
export const noLog = () => {};
