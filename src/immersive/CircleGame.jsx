import { useRef, useState } from "react";
import { FILL_ORDER, FLAT_KEYS, GEO, SHARP_KEYS, isCorrect, keyPosition, spokenName, stateAt } from "./circleOrder.js";
import CircleKeyRound from "./CircleKeyRound.jsx";
import { RingGlass } from "./RingCircle.jsx";
import { Note } from "./Signs.jsx";
import RewardScene, { useReward } from "./RewardScene.jsx";
import "./circle.css";

/* Fill in the Circle, order game, drawn over the seated picture.

   Props
   - rect: { x, y, w, h, vw, vh } the rectangle where the whole seated picture
     shows, and the screen size. Everything scales with it.
   - seatedSrc: address of the seated picture (the glass is made from it)
   - onBack(): leave to the menu
   - onLog (optional): today's log lines. circle_fill_start when Play again
     starts a new circle (the menu button logs the first start, as today) and
     circle_fill_complete when the whole game is finished. "correct" is how many keys
     were placed with no wrong tap, "total" is how many keys there were to place.

   The game: place the eight sharp keys, then for each of them (in order) count
   the sharps, name them, and play the major scale on the piano. Then the same
   for the seven flat keys. The key rounds are in CircleKeyRound.jsx. */

const LEFT_X = 150;
const RIGHT_X = 1250;
const TILE_Y = [44, 186, 328, 470, 115, 257, 399]; // four on the left, three on the right

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- the game ---------- */

export default function CircleGame({ rect, seatedSrc, onBack, onLog }) {
  const [step, setStep] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [round, setRound] = useState(null); // null, or { side, idx }: the key being played
  const clean = useRef(0); // keys placed with no wrong tap, this circle
  const tiles = useRef({});
  const [scene, playScene, endScene] = useReward();
  const st = stateAt(step);
  const scale = rect.w / GEO.w;
  const portrait = rect.vw < rect.vh;

  if (portrait) {
    const top = rect.y + Math.max(6, 0.03 * rect.h);
    return (
      <div className="cg-root">
        <div className="cg-turn" style={{ left: rect.x + 10, width: rect.w - 20, top, height: rect.y + 0.43 * rect.h - top }}>
          <div className="cg-turn-card" role="status">
            <p>Turn your screen sideways to play</p>
            <button type="button" className="cg-plain" onClick={onBack}>Back to menu</button>
          </div>
        </div>
      </div>
    );
  }

  // A film after every third key, five in all.
  if (scene) return <RewardScene kind={scene} rect={rect} onDone={endScene} />;

  if (round) {
    const keys = round.side === "sharp" ? SHARP_KEYS : FLAT_KEYS;
    const next = () => {
      if (((round.side === "flat" ? SHARP_KEYS.length : 0) + round.idx + 1) % 3 === 0) playScene();
      if (round.idx + 1 < keys.length) { setRound({ side: round.side, idx: round.idx + 1 }); return; }
      setRound(null);
      if (round.side === "flat" && onLog) onLog({ type: "circle_fill_complete", correct: clean.current, total: FILL_ORDER.length });
    };
    return (
      <CircleKeyRound
        key={round.side + round.idx}
        frame={{ rect, seatedSrc, onBack }}
        keyName={keys[round.idx]}
        side={round.side}
        kicker={(round.side === "sharp" ? "Sharp side" : "Flat side") + ", key " + (round.idx + 1) + " of " + keys.length}
        onDone={next}
      />
    );
  }

  const tap = (note, i) => {
    if (st.done) return;
    if (isCorrect(step, note)) {
      if (wrong === 0) clean.current += 1;
      setStep(step + 1);
      setWrong(0);
      // the sharp side is full, or the flat side is full: play each key of that side
      if (step + 1 === SHARP_KEYS.length) setRound({ side: "sharp", idx: 0 });
      else if (step + 1 === FILL_ORDER.length) setRound({ side: "flat", idx: 0 });
      return;
    }
    setWrong(wrong + 1);
    const el = tiles.current[i];
    if (el && el.animate && !reducedMotion()) {
      el.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" },
          { transform: "translateX(-3px)" }, { transform: "translateX(0)" }],
        { duration: 320, easing: "ease-in-out" }
      );
    }
  };

  const again = () => { setStep(0); setWrong(0); setRound(null); clean.current = 0; if (onLog) onLog({ type: "circle_fill_start" }); };
  const hint = wrong >= 2;
  const bead = st.done ? keyPosition(FILL_ORDER[FILL_ORDER.length - 1]) : keyPosition(st.target);
  const said = step === 0 ? "" : st.done ? "Circle complete" :
    `${spokenName(FILL_ORDER[step - 1])} placed. ${spokenName(st.centerKey)}, ${st.centerLabel}.`;

  return (
    <div className="cg-root">
      <div
        className="cg-stage"
        style={{ left: rect.x, top: rect.y, transform: `scale(${scale})`, "--s": scale }}
      >
        <RingGlass src={seatedSrc} scale={scale} />

        {FILL_ORDER.map((key, i) => {
          const p = keyPosition(key);
          if (i < step) {
            return (
              <div key={key} className="cg-key" style={{ left: p.x - 55, top: p.y - 55, fontSize: p.size }}>
                <Note name={key} size={p.size} />
              </div>
            );
          }
          if (i === step) return null;
          return <span key={key} className="cg-dot" style={{ left: p.x - 7, top: p.y - 7 }} />;
        })}

        <span
          className={"cg-bead" + (st.done ? " is-off" : "")}
          style={{ transform: `translate(${bead.x - 37}px, ${bead.y - 37}px)` }}
        />

        {st.done ? (
          <div className="cg-done">Circle complete</div>
        ) : (
          <>
            <div className="cg-big">{st.centerKey && <Note name={st.centerKey} size={128} />}</div>
            <div className="cg-count">{st.centerLabel}</div>
          </>
        )}

        {st.done ? (
          <>
            <button type="button" className="cg-tile cg-wide" style={{ left: LEFT_X - 40, "--y": "257px" }} onClick={again}>
              Play again
            </button>
            <button type="button" className="cg-tile cg-wide" style={{ left: RIGHT_X - 40, "--y": "257px" }} onClick={onBack}>
              Back to menu
            </button>
          </>
        ) : (
          st.buttons.map((note, i) => (
            <button
              key={note[0]}
              type="button"
              ref={(el) => { tiles.current[i] = el; }}
              className={"cg-tile" + (note.length > 1 ? " is-acc" : "") + (hint && note === st.target ? " is-hint" : "")}
              style={{ left: i < 4 ? LEFT_X : RIGHT_X, "--y": TILE_Y[i] + "px" }}
              aria-label={spokenName(note)}
              onClick={() => tap(note, i)}
            >
              <Note name={note} size={52} />
            </button>
          ))
        )}

        <div className="cg-sr" aria-live="polite">{said}</div>
      </div>

      {!st.done && (
        <button type="button" className="cg-plain cg-back" onClick={onBack}>Back to menu</button>
      )}
    </div>
  );
}
