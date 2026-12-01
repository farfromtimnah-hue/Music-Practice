import { useState } from "react";
import { GEO, spokenName } from "./circleOrder.js";
import { KEYS } from "./quizData.js";
import { QuizStage, Rich } from "./QuizKit.jsx";
import RingCircle from "./RingCircle.jsx";
import { Note } from "./Signs.jsx";
import "./quiz.css";
import "./games.css";

/* Look Up a Key. Tapping a key does what it does today: it shows that key's
   signature and its seven chords (ChordRefCard in src/App.jsx). The fifteen
   key buttons are now the places on the glass circle, and the chosen key is
   large in the middle with its count. */

const ROWS_LEFT = [44, 186, 328, 470];
const ROWS_RIGHT = [115, 257, 399];

// Today's signature line, word for word.
export function signatureLine(kd) {
  if (kd.accidentals === 0) return "No sharps or flats";
  const word = kd.accidentalType === "sharp" ? "sharp" : "flat";
  return `${kd.accidentals} ${word}${kd.accidentals > 1 ? "s" : ""}: ${kd.accidentalList.join(", ")}`;
}

export default function LookupGame({ rect, seatedSrc, onBack }) {
  const [name, setName] = useState(null);
  const kd = name ? KEYS.find((k) => k.name === name) : null;
  const scale = rect.w / GEO.w;

  return (
    <QuizStage rect={rect} onBack={onBack}>
      <RingCircle src={seatedSrc} scale={scale}
        look={(k) => ({ lit: k === name, onTap: () => setName(k), label: spokenName(k) + " major" })}>
        <div className={"rc-center" + (kd ? " is-tight" : "")} data-qz="lookup" data-key={name || ""} aria-live="polite">
          {kd ? (
            <>
              <div className="lk-title">
                <span className="rc-big lk-key"><Note name={kd.name} size={96} /></span>
                <span className="rc-sub">Major</span>
              </div>
              <div className="rc-sub lk-sig" aria-label={signatureLine(kd)}>
                <span aria-hidden="true">{signatureLine(kd).split(":")[0]}</span>
                {kd.accidentals > 0 && (
                  <span className="lk-list" aria-hidden="true">
                    {kd.accidentalList.map((n, i) => (
                      <span key={n} className="lk-item"><Rich text={n} size={30} />{i < kd.accidentalList.length - 1 ? "," : ""}</span>
                    ))}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="rc-mid">Key Lookup</div>
              <div className="rc-sub">Pick the key your song is in. See all the chords.</div>
            </>
          )}
        </div>
      </RingCircle>
      {kd && kd.chords.map((c, i) => (
        <div key={kd.name + c.num}
          className={"lk-chord is-" + c.quality + ([1, 4, 5].includes(c.num) ? " is-main" : "")}
          style={{ left: i < 4 ? 24 : 1204, width: 372, "--y": (i < 4 ? ROWS_LEFT[i] : ROWS_RIGHT[i - 4]) + "px" }}
          role="group" aria-label={`Chord ${c.num}: ${spokenName(c.name)} ${c.quality === "dim" ? "diminished" : c.quality}`}>
          <span className="lk-num" aria-hidden="true">{c.num}</span>
          <span className="lk-name" aria-hidden="true"><Rich text={c.name} size={46} /></span>
          <span className="lk-q" aria-hidden="true">{c.quality === "dim" ? "diminished" : c.quality}</span>
        </div>
      ))}
    </QuizStage>
  );
}
