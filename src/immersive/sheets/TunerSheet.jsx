import { useLayoutEffect } from "react";
import Sheet from "../Sheet.jsx";
import Tuner from "../../tuner/Tuner.jsx";
import "./tuner.css";

/* The Tuner, as the live app shows it, inside the dark sheet.

   The Tuner means to let go of the microphone when it is taken off the
   screen, but measured in this preview it does not always: when it opens it
   starts listening twice, keeps hold of only one of the two, and so leaves
   one microphone stream (and one audio context) running after the child has
   left. It can also be left while it is still starting. The Tuner's own
   files are not to be changed here, so this sheet keeps a lock on the
   outside: it remembers every stream and every audio context opened while
   the sheet is up, stops all of them the instant the child leaves, and
   refuses any microphone request that arrives after that. While the sheet
   is open every request passes straight through, unchanged. */
const guard = { real: null, own: false, wrapped: null, streams: new Set(), left: false, timer: 0, ctxs: new Set(), realCtx: {} };

const CTX_NAMES = ["AudioContext", "webkitAudioContext"];
function watchContexts() {
  CTX_NAMES.forEach((name) => {
    const Real = window[name];
    if (!Real || guard.realCtx[name]) return;
    guard.realCtx[name] = Real;
    window[name] = class extends Real {
      constructor(...args) { super(...args); guard.ctxs.add(this); }
    };
  });
}
function unwatchContexts() {
  CTX_NAMES.forEach((name) => {
    if (guard.realCtx[name]) { window[name] = guard.realCtx[name]; delete guard.realCtx[name]; }
  });
}
// A moment later, so the Tuner's own tidy up goes first and this only
// closes what it left behind.
function closeContexts() {
  setTimeout(() => {
    if (!guard.left) return;
    guard.ctxs.forEach((c) => { if (c.state !== "closed") { try { c.close().catch(() => {}); } catch (e) { /* already closed */ } } });
    guard.ctxs.clear();
  }, 30);
}

const stopStream = (s) => {
  try { s.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* already stopped */ } }); } catch (e) { /* not a stream */ }
};

function watchMic() {
  const md = typeof navigator !== "undefined" ? navigator.mediaDevices : null;
  clearTimeout(guard.timer);
  guard.left = false;
  watchContexts();
  if (!md || !md.getUserMedia || guard.real) return;
  guard.own = Object.prototype.hasOwnProperty.call(md, "getUserMedia");
  guard.real = md.getUserMedia;
  guard.wrapped = function (constraints) {
    if (guard.left) return Promise.reject(new DOMException("The tuner is closed.", "NotAllowedError"));
    return guard.real.call(md, constraints).then((stream) => {
      if (guard.left) {
        stopStream(stream);
        throw new DOMException("The tuner is closed.", "NotAllowedError");
      }
      guard.streams.add(stream);
      return stream;
    });
  };
  md.getUserMedia = guard.wrapped;
}

function stopMic() {
  guard.left = true;
  guard.streams.forEach(stopStream);
  guard.streams.clear();
  closeContexts();
}

// Put the browser's own function back, once a start that was still running
// has had time to finish and be refused.
function unwatchMic() {
  stopMic();
  clearTimeout(guard.timer);
  guard.timer = setTimeout(() => {
    const md = navigator.mediaDevices;
    if (guard.real && md && md.getUserMedia === guard.wrapped) {
      if (guard.own) md.getUserMedia = guard.real; else delete md.getUserMedia;
    }
    guard.real = null; guard.wrapped = null;
    unwatchContexts();
  }, 10000);
}

export default function TunerSheet({ onBack, seatedSrc, role }) {
  // A layout effect runs before the Tuner's own start, so the lock is in
  // place before the first microphone request.
  useLayoutEffect(() => { watchMic(); return unwatchMic; }, []);

  const isTeacher = !!(role && role.teacher);
  const instrument = isTeacher ? "guitar" : (role && role.instrument) || "guitar";

  return (
    <Sheet title="Tuner" name="tuner" wide onBack={() => { stopMic(); onBack(); }} seatedSrc={seatedSrc}>
      {(leave) => (
        <Tuner instrument={instrument} isTeacher={isTeacher} onBack={() => { stopMic(); leave(); }} />
      )}
    </Sheet>
  );
}
