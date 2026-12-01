import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { glassParts, paintGlass } from "./glass.js";

// Pictures that have already loaded, so a new sheet of glass can be painted
// before the screen is first drawn (no blink between two screens of a game).
const loaded = new Map();

// A canvas of liquid glass, painted once. "draw" must be a stable function
// (made once, outside render), or the glass repaints on every render.
export default function Glass({ src, scale, region, draw, lit, keysClear, veil, className = "cg-glass" }) {
  const ref = useRef(null);
  const [img, setImg] = useState(() => loaded.get(src) || null);
  const [instant] = useState(() => loaded.has(src));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (loaded.has(src)) { setImg(loaded.get(src)); return undefined; }
    let alive = true;
    const im = new Image();
    im.onload = () => { loaded.set(src, im); if (alive) setImg(im); };
    im.src = src;
    return () => { alive = false; im.onload = null; };
  }, [src]);

  // Pixels per design unit, in coarse steps so a small resize does not repaint.
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const k = Math.min(2.5, Math.max(0.75, Math.ceil(scale * dpr * 4) / 4));

  useLayoutEffect(() => {
    if (!img || !ref.current) return;
    const { room, shadow } = glassParts(img, draw);
    paintGlass(ref.current, { room, shadow, draw, k, region, lit, keysClear, veil });
    setReady(true);
  }, [img, k, draw, region, lit, keysClear, veil]);

  return <canvas ref={ref} className={className + (ready ? " is-on" : "") + (instant ? " is-instant" : "")} aria-hidden="true" />;
}
