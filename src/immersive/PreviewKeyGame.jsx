import { useState } from "react";
import { GEO, countLabel, spokenName } from "./circleOrder.js";
import { KEYS } from "./quizData.js";
import { Pill, QuizStage } from "./QuizKit.jsx";
import RingCircle from "./RingCircle.jsx";
import { Note } from "./Signs.jsx";
import PracticeGame from "./PracticeGame.jsx";
import "./quiz.css";
import "./games.css";

/* Preview This Key, the teacher's version of Start Practice, with the key
   lock. Today the lock is the circle on the teacher's home screen: tap a key
   to lock it, and every round then uses that key until it is unlocked. Here
   the same circle (now the glass circle) opens first, then the same rounds.

   lockedKey / onLock: the lock lives in main.jsx, so it is still there when
   the teacher comes back to this screen. */

export default function PreviewKeyGame({ rect, seatedSrc, onBack, lockedKey, onLock, onLog }) {
  const [playing, setPlaying] = useState(false);
  const scale = rect.w / GEO.w;

  if (playing) return <PracticeGame rect={rect} seatedSrc={seatedSrc} onBack={onBack} lockedKey={lockedKey} onLog={onLog} />;

  const lockedName = lockedKey ? lockedKey.name : null;
  return (
    <QuizStage rect={rect} onBack={onBack}>
      <RingCircle src={seatedSrc} scale={scale}
        look={(k) => ({
          lit: k === lockedName,
          onTap: () => onLock(KEYS.find((x) => x.name === k)),
          label: "Lock " + spokenName(k),
        })}>
        <div className="rc-center" data-qz="lock" data-key={lockedName || ""} aria-live="polite">
          {lockedKey ? (
            <>
              <div className="rc-big"><Note name={lockedName} size={128} /></div>
              <div className="rc-sub">Locked Key</div>
              <div className="rc-sub lk-sig">{countLabel(lockedName)}</div>
            </>
          ) : (
            <>
              <div className="rc-mid">No key locked</div>
              <div className="rc-sub">70% worship keys</div>
            </>
          )}
        </div>
      </RingCircle>
      <div className="rc-note" style={{ left: 30, top: 150 }}>
        <span className="rc-note-title">Teacher Mode</span>
        Tap a key on the circle to lock it for students.
      </div>
      <Pill raw="Preview This Key" place={{ side: "right", y: lockedKey ? 186 : 257 }} variant="long" state="selected"
        onClick={() => setPlaying(true)} />
      {lockedKey && (
        <Pill raw="Unlock — use weighted random" place={{ side: "right", y: 328 }} variant="long" onClick={() => onLock(null)} />
      )}
    </QuizStage>
  );
}
