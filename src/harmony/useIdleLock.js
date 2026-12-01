import { useCallback, useEffect, useRef } from "react";
import { LOCK_MS } from "./flow.js";

/* The 15 minute lock, as today: any touch, click or key press starts the
   wait again. "armed" is false on screens that never lock (sign in, the lock
   itself, the invite page). Returns a function that starts the wait again,
   which the Songbook calls so an open chart holds the lock off. */
export function useIdleLock(armed, onLock) {
  const timer = useRef(null);
  const lockRef = useRef(onLock);
  lockRef.current = onLock;
  const reset = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (armed) timer.current = setTimeout(() => lockRef.current(), LOCK_MS);
  }, [armed]);
  useEffect(() => {
    const evts = ["touchstart", "touchmove", "click", "keydown"];
    evts.forEach((e) => window.addEventListener(e, reset));
    reset();
    return () => { evts.forEach((e) => window.removeEventListener(e, reset)); if (timer.current) clearTimeout(timer.current); };
  }, [reset]);
  return reset;
}
