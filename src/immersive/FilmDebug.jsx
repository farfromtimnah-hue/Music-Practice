import { useEffect, useRef, useState } from "react";

/* A small on screen readout of the two opening films, shown only when the
   address carries ?filmdebug. It exists to find out why a device skips the
   films (for example an iPad that goes straight to the menu). It changes
   nothing and is not drawn for anyone else. */

export const FILM_DEBUG = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("filmdebug");

const EVENTS = ["loadstart", "loadedmetadata", "loadeddata", "canplay", "playing", "pause", "ended", "stalled", "suspend", "waiting", "seeking", "seeked", "error", "abort"];

export default function FilmDebug({ aRef, bRef, view, still, why, needEnter, skipFilm }) {
  const [text, setText] = useState("");
  const log = useRef([]);
  const t0 = useRef(performance.now());

  useEffect(() => {
    const off = [];
    [["A", aRef.current], ["B", bRef.current]].forEach(([name, v]) => {
      if (!v) return;
      EVENTS.forEach((e) => {
        const fn = () => {
          const err = v.error ? " err=" + v.error.code : "";
          log.current.push(((performance.now() - t0.current) / 1000).toFixed(1) + " " + name + " " + e + " rs=" + v.readyState + err);
        };
        v.addEventListener(e, fn);
        off.push(() => v.removeEventListener(e, fn));
      });
    });
    return () => off.forEach((f) => f());
  }, [aRef, bRef]);

  useEffect(() => {
    const id = setInterval(() => {
      const row = (name, v) => (!v ? name + " none" : name + " rs=" + v.readyState + " net=" + v.networkState + " paused=" + v.paused
        + " t=" + v.currentTime.toFixed(2) + "/" + (v.duration || 0).toFixed(2) + (v.error ? " ERR " + v.error.code : ""));
      setText([
        "filmdebug  " + ((performance.now() - t0.current) / 1000).toFixed(1) + " s",
        "view=" + view + " still=" + still + " skipFilm=" + skipFilm + " needEnter=" + needEnter,
        "why=" + (why || "(not skipped)"),
        "online=" + navigator.onLine + " hash=" + (window.location.hash || "(none)"),
        row("A", aRef.current), row("B", bRef.current),
        "--", ...log.current.slice(-12),
      ].join("\n"));
    }, 250);
    return () => clearInterval(id);
  }, [aRef, bRef, view, still, why, needEnter, skipFilm]);

  return (
    <pre aria-hidden="true" style={{
      position: "fixed", left: 6, top: 6, zIndex: 99999, margin: 0, padding: "6px 8px", maxWidth: "92vw",
      color: "#fff", background: "rgba(0,0,0,0.78)", font: "11px/1.35 Menlo, monospace", whiteSpace: "pre-wrap",
      pointerEvents: "none", borderRadius: 6,
    }}>{text}</pre>
  );
}
