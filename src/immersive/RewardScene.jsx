import { useCallback, useEffect, useRef, useState } from "react";
import "./circle.css";
import { nextScene } from "./rewardPicker.js";
import { readSession } from "../harmony/session.js";

/* The window reward scenes: a short film that plays in the window when someone
   finishes something. Which film is chosen in rewardPicker.js.

   Rules this file keeps
   - Only the part of the film ABOVE the piano is ever drawn. The piano, its lid,
     keys and lettering are always the seated picture, pixel for pixel. The
     film is laid over the seated picture and cut along the top outline of the
     piano (REWARD_CLIP), a little above it, so no piano pixel of the film shows.
   - The films were made by squeezing seated-all-up.png to 1280 by 704, so each
     film is stretched back over the same rectangle as the still (kx 2.8000, ky
     2.8636, no shift, measured in scripts/e2e/reward-scenes.mjs's notes and in
     the report). object-fit: fill does exactly that.
   - A scene never blocks or traps a game. Reduced motion, a device that is
     offline, a film that cannot load, one that has not started after 4 seconds,
     one that stalls, a hidden page, a screen turned upright: the scene is
     skipped or ended and the game goes on.
   - The film is only mounted while the scene plays. When it ends the source is
     removed and load() is called, so nothing keeps decoding in the background. */

const BASE = import.meta.env.BASE_URL + "immersive/";

const FADE_MS = 520;     // fade of the film in and out, in step with the CSS
const START_MS = 4000;   // not started by now: skip it silently
const STALL_MS = 4000;   // stopped moving for this long: end it

// Top outline of the piano in the 3584 by 2016 picture, traced from the real
// picture (left to right), then lifted OFF pixels so the film's own, slightly
// soft piano edge stays hidden. The sides, below the end points, show the still.
const W = 3584;
const H = 2016;
const OFF = 3;
const OUTLINE = [
  [0, 1112], [100, 1112], [130, 1105], [142, 1097], [207, 1087], [260, 1074], [327, 1062], [407, 1045], [540, 1020],
  [617, 1003], [713, 990], [870, 965], [1000, 948], [1100, 935], [1150, 928], [1250, 920], [1350, 915], [1450, 912],
  [1550, 910], [1650, 909], [1700, 908], [1900, 910], [2000, 913], [2100, 919], [2200, 925], [2300, 936], [2400, 945],
  [2500, 957], [2600, 968], [2700, 979], [2800, 988], [2900, 996], [3000, 1012], [3080, 1023], [3183, 1046],
  [3300, 1072], [3417, 1095], [3463, 1102], [3477, 1108], [3584, 1108],
];
const pct = (v, total) => +((v / total) * 100).toFixed(4) + "%";
export const REWARD_CLIP =
  "polygon(0% 0%, " + OUTLINE.map(([x, y]) => pct(x, W) + " " + pct(y - OFF, H)).join(", ") + ", 100% 0%)";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Whether a scene may start at all. Silent "no" when it may not.
export const canPlayReward = () =>
  !reducedMotion() && (typeof navigator === "undefined" || navigator.onLine !== false);

/* Each game keeps which scene is showing in this hook.
   scene: null or a film id. play() picks one and starts it (or does nothing
   when it may not). end() is given to <RewardScene onDone>. When a scene ends,
   the screen that follows fades in softly. */
export function useReward() {
  const [scene, setScene] = useState(null);
  const was = useRef(null);
  useEffect(() => {
    if (was.current && !scene) {
      const el = document.querySelector(".imo-stage .cg-stage");
      if (el && el.animate && !reducedMotion()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    }
    was.current = scene;
  }, [scene]);
  const play = useCallback(() => { if (canPlayReward()) setScene(nextScene((readSession() || {}).name || "teacher")); }, []);
  const end = useCallback(() => setScene(null), []);
  return [scene, play, end];
}

export default function RewardScene({ kind, rect, onDone }) {
  const vid = useRef(null);
  const shown = useRef(false);
  const closing = useRef(false);
  const timers = useRef({});
  const done = useRef(onDone);
  done.current = onDone;
  const [on, setOn] = useState(false);
  const portrait = rect.vw < rect.vh;

  // Fade out and hand back to the game. Before anything is visible, hand back at once.
  const finish = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (!shown.current) { done.current(); return; }
    setOn(false);
    timers.current.fade = setTimeout(() => done.current(), FADE_MS);
  }, []);

  useEffect(() => {
    const v = vid.current;
    if (!v) return undefined;
    const t = timers.current;
    let last = -1;
    let lastMove = performance.now();
    const playing = () => { clearTimeout(t.start); if (closing.current) return; shown.current = true; setOn(true); };
    const hidden = () => { if (document.hidden) finish(); };
    v.addEventListener("playing", playing);
    v.addEventListener("ended", finish);
    v.addEventListener("error", finish);
    document.addEventListener("visibilitychange", hidden);
    v.muted = false; // the films have music
    v.src = BASE + "films/reward-" + kind + ".mp4";
    const p = v.play();
    // A browser that refuses sound without a tap still gets the picture.
    if (p && p.catch) p.catch(() => { v.muted = true; const q = v.play(); if (q && q.catch) q.catch(finish); });
    t.start = setTimeout(() => { if (!shown.current) finish(); }, START_MS);
    t.watch = setInterval(() => {
      if (!shown.current || closing.current) return;
      const now = performance.now();
      if (v.currentTime !== last) { last = v.currentTime; lastMove = now; }
      else if (now - lastMove > STALL_MS) finish();
    }, 500);
    return () => {
      clearTimeout(t.start); clearTimeout(t.fade); clearInterval(t.watch);
      v.removeEventListener("playing", playing);
      v.removeEventListener("ended", finish);
      v.removeEventListener("error", finish);
      document.removeEventListener("visibilitychange", hidden);
      v.pause();
      v.removeAttribute("src");
      v.load(); // release the film
    };
  }, [kind, finish]);

  // Turned upright: the games ask to be turned sideways, so the scene steps aside.
  useEffect(() => { if (portrait) finish(); }, [portrait, finish]);

  return (
    <div className="cg-root rw-root" data-reward={kind}>
      <div className={"rw-clip" + (on ? " is-on" : "")}
        style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, clipPath: REWARD_CLIP, WebkitClipPath: REWARD_CLIP }}>
        <video ref={vid} className="rw-video" playsInline preload="auto" disablePictureInPicture
          tabIndex={-1} aria-hidden="true" />
      </div>
      <div className="cg-sr" role="status">A short celebration is playing. Press Skip to go on.</div>
      <button type="button" className="cg-plain cg-back" onClick={finish}>Skip</button>
    </div>
  );
}
