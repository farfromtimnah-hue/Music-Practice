import { FILL_ORDER, GEO, keyPosition, spiralPoints, spokenName } from "./circleOrder.js";
import Glass from "./Glass.jsx";
import { Note } from "./Signs.jsx";
import "./circle.css";
import "./ring.css";

/* The overlapping glass circle, shared by every activity that shows a circle
   of fifths. The sharps run on the outer line; D flat, G flat and C flat sit
   inside C sharp, F sharp and B. Sizes are in 1600 by 900 units; put it inside
   a .cg-stage.

   Props
   - src, scale: the seated picture and the stage scale (for the glass)
   - look(key): what one place shows. Return an object with any of
       show: "name" (default), "dot", "mark" or "none"
       mark: the text for "mark" (a slot number)
       count: small text under the name (how many sharps or flats)
       lit: true puts the place on a pale blue bead
       onTap: makes the place a button
       label: what a screen reader says for the button
   - bead: key whose place carries the moving bead (the place to fill next)
   - children: what sits in the middle */

export const RING_REGION = { x: 440, y: 0, w: 720, h: 680 };
export const KEYS_CLEAR = 668; // the keys begin just below this line in the seated picture
const PTS = spiralPoints();

function strokeBand(ctx, pts, width, style) {
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = style;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

// One spiral stroke, 86 wide. "grow" widens the band on both edges.
export const drawBand = (ctx, grow, style) => strokeBand(ctx, PTS, GEO.band + 2 * grow, style);
export const BAND_LIT = [560, 0, 1040, 660];

export function RingGlass({ src, scale }) {
  return (
    <div className="cg-glass-box" style={{ left: RING_REGION.x, top: RING_REGION.y, width: RING_REGION.w, height: RING_REGION.h }}>
      <Glass src={src} scale={scale} region={RING_REGION} draw={drawBand} lit={BAND_LIT} keysClear={KEYS_CLEAR} />
    </div>
  );
}

const HIT = 104; // tap size of one place, never under 44 real pixels on a phone

export default function RingCircle({ src, scale, look, bead, children }) {
  const beadAt = bead ? keyPosition(bead) : null;
  return (
    <>
      <RingGlass src={src} scale={scale} />
      {beadAt && (
        <span className="cg-bead" style={{ transform: `translate(${beadAt.x - 37}px, ${beadAt.y - 37}px)` }} />
      )}
      {FILL_ORDER.map((key) => {
        const p = keyPosition(key);
        const v = (look && look(key)) || {};
        const show = v.show || "name";
        if (show === "none") return null;
        let inner;
        if (show === "dot") inner = <span className="rc-dot" />;
        else if (show === "mark") inner = <span className="rc-mark">{v.mark}</span>;
        else {
          inner = (
            <span className={"rc-name" + (v.count != null ? " has-count" : "")} style={{ fontSize: p.size }}>
              <Note name={key} size={p.size} />
              {v.count != null && <span className="rc-count">{v.count}</span>}
            </span>
          );
        }
        const cls = "rc-place" + (v.lit ? " is-lit" : "") + (v.onTap ? " is-tap" : "");
        const style = { left: p.x - HIT / 2, top: p.y - HIT / 2, width: HIT, height: HIT };
        return v.onTap ? (
          <button key={key} type="button" className={cls} style={style} aria-label={v.label || spokenName(key)}
            aria-pressed={v.lit ? true : undefined} onClick={v.onTap}>{inner}</button>
        ) : (
          <div key={key} className={cls} style={style}>{inner}</div>
        );
      })}
      {children}
    </>
  );
}
