import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import HudIcon from "./hudIcons.jsx";
import { fitToVisibleViewport } from "./visibleViewport.js";
import { filmFallback } from "../harmony/flow.js";
import FilmDebug, { FILM_DEBUG } from "./FilmDebug.jsx";
import "./opening.css";

/* Immersive opening: arrival film, walk to the piano, heads up menu over the
   windows, then a camera rush into the picked button that lands seated at the
   keys.

   Props
   - items: [{ id, label, icon, lang? }] in display order
   - onPick(item): called once the seated view has landed
   - renderSeated(item, backToMenu): optional content shown over the window
     area of the seated picture
   - renderStage(item, backToMenu, rect): optional full screen content over the
     seated view. rect = { x, y, w, h, vw, vh } is where the whole seated
     picture shows, so a game can scale with it
   - replayLabel: optional, shows a quiet replay button on the menu
   - menuExtras: optional quiet controls shown in the bottom right corner of
     the menu. An item with an "action" function runs it instead of opening
     an activity (used for the teacher's "next group" button)
   - menuLeft, menuNote: optional quiet content for the bottom left corner and
     the bottom middle of the menu
   - films: { arrival, walk, still } file names inside assetBase. "still" is a
     picture of the last frame of "walk"
   - skipFilm: start on the menu over the still picture, and load no film
   - initialItem: with skipFilm, open this item at once instead of the menu
   - onMenu(): called each time the menu comes back from an activity
   - control: optional ref. It is given { open(id), menu() } so the app can
     open an activity or return to the menu from outside
   - assetBase: folder that holds the films, the still and seated-all-up.png

   The films never block the app. If either fails to load, if nothing moves
   for 6 seconds, or if the device is offline, the menu shows over the still
   picture (see filmFallback in src/harmony/flow.js). */

const HOUSE_FILMS = { arrival: "arrival.mp4", walk: "to-piano.mp4", still: "menu-still.jpg" };

const FRAME_W = 1312;
const FRAME_H = 672;
const FRAME_A = FRAME_W / FRAME_H;
const SEAT_A = 3584 / 2016;
const PIANO_TOP = 0.497;        // top of the piano in the held frame, as a share of frame height
const MENU_CENTER = 0.27;       // where the menu likes to sit, as a share of frame height
const SEAT_WINDOW_BOTTOM = 0.43; // the seated picture is all window above this line
const BG = "#0b0a0d";

const SHORT_H = 430;             // at or under this height, sideways, the menu uses its short layout

const FADE_MS = 150;
const RUSH_MS = 450;
const SETTLE_MS = 350;

// The join between the two films. Measured with scripts/measure-video-join.py:
// the last frame of arrival.mp4 lines up with frame 2 of to-piano.mp4 (frames 0
// and 1 repeat a moment the first film already showed), apart from a small
// vertical stretch. So the second film waits on frame 2, wears the measured
// correction (see .imo-video-b in opening.css), and eases it away as it plays.
// The camera also pushes in about twice as fast at the end of the first film
// (0.78 percent a frame) as at the start of the second (0.36 percent a frame).
// The .imo-carry wrapper keeps that push going and lets it die away, so the
// camera seems to ease down instead of stopping short.
const B_START = 2.2 / 24;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function mkCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// Draw one picture several times at growing scale around a point.
// The stacked copies average into a radial motion blur.
function drawZoom(ctx, buf, cx, cy, scale, spread, copies) {
  const n = spread < 0.002 ? 1 : copies;
  for (let i = 0; i < n; i++) {
    const k = scale * (1 + spread * (n > 1 ? i / (n - 1) : 0));
    ctx.globalAlpha = 1 / (i + 1);
    ctx.setTransform(k, 0, 0, k, cx - cx * k, cy - cy * k);
    ctx.drawImage(buf, 0, 0);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}

function drawBloom(ctx, W, H, cx, cy, glow, flood) {
  if (glow > 0.003) {
    const R = Math.hypot(W, H) * (0.22 + 0.7 * glow);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, `rgba(255,241,222,${0.8 * glow})`);
    g.addColorStop(0.45, `rgba(214,229,242,${0.3 * glow})`);
    g.addColorStop(1, "rgba(214,229,242,0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
  }
  if (flood > 0.003) {
    ctx.fillStyle = `rgba(255,246,234,${flood})`;
    ctx.fillRect(0, 0, W, H);
  }
}

export default function Opening({
  items,
  onPick,
  renderSeated,
  renderStage,
  replayLabel,
  menuExtras,
  menuLeft,
  menuNote,
  films = HOUSE_FILMS,
  skipFilm = false,
  initialItem = null,
  onMenu,
  control,
  assetBase = import.meta.env.BASE_URL + "immersive/",
}) {
  const rootRef = useRef(null);
  const frameRef = useRef(null);
  const aRef = useRef(null);
  const bRef = useRef(null);
  const hudRef = useRef(null);
  const canvasRef = useRef(null);
  const slotRef = useRef(null);
  const btnRefs = useRef({});
  const geo = useRef(null);
  const bufs = useRef({});
  const seatImg = useRef(null);
  const alive = useRef(true);
  const aDone = useRef(false);
  const bStarted = useRef(false);
  const priming = useRef(false);
  const busy = useRef(false);
  const stageTimer = useRef(0);
  const stillImg = useRef(null);
  const viewRef = useRef("film");

  // With skipFilm the room opens on the still picture: on the menu, or
  // already seated at the item the app asked for.
  const firstItem = skipFilm ? initialItem : null;
  const [view, setView] = useState(skipFilm ? (firstItem ? "seated" : "menu") : "film"); // film, menu, rush, seated
  const [still, setStill] = useState(skipFilm); // true: the still picture stands in for the films
  const [bOn, setBOn] = useState(false);
  const [menuEnter, setMenuEnter] = useState(false);
  const [picked, setPicked] = useState(firstItem);
  const [fly, setFly] = useState(false);
  const [seatedOn, setSeatedOn] = useState(!!firstItem);
  const [seatedInstant, setSeatedInstant] = useState(!!firstItem);
  const [needEnter, setNeedEnter] = useState(false);
  const [why, setWhy] = useState("");                // why the films were skipped (shown only by ?filmdebug)
  const [compact, setCompact] = useState(false);
  const [seat, setSeat] = useState(null);
  const [stageItem, setStageItem] = useState(firstItem);
  viewRef.current = view;

  /* ---------- layout, from the real rendered rectangles ---------- */

  const prepSeatBuffer = useCallback(() => {
    const g = geo.current;
    const img = seatImg.current;
    if (!g || !img) return false;
    const sc = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = Math.round(g.vw * sc);
    const H = Math.round(g.vh * sc);
    const b = bufs.current;
    if (b.W !== W || b.H !== H) {
      b.W = W; b.H = H; b.sc = sc;
      b.held = mkCanvas(W, H);
      b.seat = mkCanvas(W, H);
      b.low = mkCanvas(Math.ceil(W / 8), Math.ceil(H / 8));
      b.seatKey = "";
    }
    const key = [W, H, g.sx, g.sy, g.sw, g.sh].join(",");
    if (b.seatKey !== key) {
      const c = b.seat.getContext("2d");
      c.fillStyle = BG;
      c.fillRect(0, 0, W, H);
      c.imageSmoothingQuality = "high";
      c.drawImage(img, g.sx * sc, g.sy * sc, g.sw * sc, g.sh * sc);
      const l = b.low.getContext("2d");
      l.imageSmoothingQuality = "high";
      l.drawImage(b.seat, 0, 0, b.low.width, b.low.height);
      b.seatKey = key;
    }
    return true;
  }, []);

  const relayout = useCallback(() => {
    const root = rootRef.current;
    const hud = hudRef.current;
    const frame = frameRef.current;
    if (!root || !hud || !frame) return;
    const vw = root.clientWidth;
    const vh = root.clientHeight;
    if (!vw || !vh) return;
    const menuH = hud.offsetHeight;
    const portrait = vw < vh;

    let fw;
    let fh;
    if (portrait) {
      fw = vw;                       // contain: the whole frame shows
      fh = vw / FRAME_A;
    } else {
      const s = Math.max(vw / FRAME_W, vh / FRAME_H); // cover
      fw = FRAME_W * s;
      fh = FRAME_H * s;
      const maxW = vw / 0.62;        // never crop into the piano
      const maxH = vh / 0.86;        // never crop the windows away
      if (fw > maxW) { fw = maxW; fh = fw / FRAME_A; }
      if (fh > maxH) { fh = maxH; fw = fh * FRAME_A; }
    }
    const fx = (vw - fw) / 2;
    // Wider than the film: crop the ceiling, never the piano legs.
    let fy = fh > vh ? vh - fh : (vh - fh) / 2;

    // A phone on its side, with the browser's bars showing, leaves about 300
    // to 400 points of height. The menu then sits closer to the top edge and
    // to the piano (and its buttons are smaller, see opening.css), so every
    // button stays on screen.
    const short = !portrait && vh <= SHORT_H;
    const safe = short ? 6 : 10;
    const gap = short ? 10 : 26;     // clear air between the lowest button and the piano
    let menuTop;
    if (portrait) {
      // The frame is small here, so the menu sits in the dark space right above it.
      const join = 18;
      const top0 = Math.max(safe, (vh - (menuH + join + fh)) / 2);
      menuTop = top0;
      fy = Math.min(top0 + menuH + join, Math.max(vh - fh, 0));
    } else {
      const need = safe + menuH + gap - PIANO_TOP * fh;
      if (fy < need) fy = Math.max(fy, Math.min(need, vh - fh));
      const pianoTop = fy + PIANO_TOP * fh;
      menuTop = fy + MENU_CENTER * fh - menuH / 2;
      menuTop = Math.min(menuTop, pianoTop - gap - menuH);
      menuTop = Math.max(menuTop, Math.min(safe, pianoTop - gap - menuH));
      // Never above the visible top. If the menu still has no room, the room
      // slides down with it, so the buttons stay clear of the piano.
      if (menuTop < safe) { fy += safe - menuTop; menuTop = safe; }
    }

    frame.style.left = fx + "px";
    frame.style.top = fy + "px";
    frame.style.width = fw + "px";
    frame.style.height = fh + "px";
    hud.style.top = menuTop + "px";

    const sw = Math.min(vw, vh * SEAT_A);
    const sh = sw / SEAT_A;
    const sx = (vw - sw) / 2;
    const sy = (vh - sh) / 2;
    const slot = slotRef.current;
    const slotTop = sy + Math.max(6, 0.03 * sh);
    const slotH = sy + SEAT_WINDOW_BOTTOM * sh - slotTop;
    if (slot) {
      slot.style.left = sx + 10 + "px";
      slot.style.width = sw - 20 + "px";
      slot.style.top = slotTop + "px";
      slot.style.height = slotH + "px";
    }
    setCompact(slotH < 140);
    geo.current = { vw, vh, fx, fy, fw, fh, sx, sy, sw, sh };
    setSeat((old) =>
      old && old.x === sx && old.y === sy && old.w === sw && old.h === sh && old.vw === vw && old.vh === vh
        ? old
        : { x: sx, y: sy, w: sw, h: sh, vw, vh }
    );
  }, []);

  useLayoutEffect(() => {
    relayout();
    const again = () => relayout();
    window.addEventListener("resize", again);
    // Size the room to the part of the page the browser really shows.
    const unfit = fitToVisibleViewport(rootRef.current, again);
    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(again);
      if (hudRef.current) ro.observe(hudRef.current);
      if (rootRef.current) ro.observe(rootRef.current);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again).catch(() => {});
    return () => {
      window.removeEventListener("resize", again);
      unfit();
      if (ro) ro.disconnect();
    };
  }, [relayout, items]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  /* ---------- loading and the two films ---------- */

  // Put the waiting second film on the frame that matches the join. Never jump
  // inside a film that has no picture data yet: on iPhone that jump never
  // finishes, and the film then never reports that it ended.
  const cueB = useCallback(() => {
    const b = bRef.current;
    if (!b || bStarted.current || priming.current || b.readyState < 2) return;
    try { if (Math.abs(b.currentTime - B_START) > 0.01) b.currentTime = B_START; } catch (e) { /* not seekable yet */ }
  }, []);

  // Show the second film. It is already sitting on (or playing from) the frame
  // that matches the first film's last frame, so this swap shows no change.
  const revealB = useCallback(() => {
    const b = bRef.current;
    if (!alive.current || !b) return;
    if (b.parentNode) b.parentNode.classList.add("is-on"); // at once, without waiting for a render
    setBOn(true);
  }, []);

  const playB = useCallback(() => {
    const b = bRef.current;
    if (!b || bStarted.current) return false;
    if (priming.current || b.readyState < 3 || b.seeking) return false; // the arrival film keeps holding its last frame meanwhile
    bStarted.current = true;
    b.muted = true;
    const p = b.play();
    if (p && p.catch) {
      p.catch((err) => {
        bStarted.current = false;
        if (err && err.name === "NotAllowedError") setNeedEnter(true);
      });
    }
    return true;
  }, []);

  // iPhone Safari reads only a film's basic facts until play() is called,
  // whatever "preload" says. So the second film is started once, out of sight,
  // to make it load, then paused and put back on its join frame. Waiting for it
  // to load before calling play() froze the opening at the doorway.
  const primeB = useCallback(() => {
    const b = bRef.current;
    if (!b || bStarted.current || priming.current || b.readyState >= 3) return;
    priming.current = true;
    b.muted = true;
    const loaded = () => {
      priming.current = false;
      if (!alive.current || bRef.current !== b || bStarted.current) return;
      b.pause();
      cueB();
      if (aDone.current && playB()) revealB(); // otherwise "seeked" starts it
    };
    const p = b.play();
    if (p && p.then) p.then(loaded, () => { priming.current = false; });
    else loaded();
  }, [cueB, playB, revealB]);

  const maybeStartB = useCallback(() => {
    if (!aDone.current) return;
    if (bStarted.current || playB()) revealB();
    else primeB(); // does nothing once the film has loaded
  }, [playB, revealB, primeB]);

  const finishA = useCallback(() => { aDone.current = true; maybeStartB(); }, [maybeStartB]);

  // Follow the first film frame by frame near its end. The second film is set
  // going two frames early, because a film needs about that long to start
  // moving, and it is revealed the moment the first film shows its last frame.
  // Waiting for the "ended" event instead leaves a visible pause.
  const watchA = useCallback(() => {
    const a = aRef.current;
    if (!a) return;
    const nearEnd = () => a.duration > 0 && !a.seeking && a.currentTime > a.duration - 0.5;
    const step = (t) => {
      if (!nearEnd()) return false;
      if (t >= a.duration - 3.2 / 24) playB();
      if (t >= a.duration - 1.2 / 24) { finishA(); return true; }
      return false;
    };
    if (a.requestVideoFrameCallback) {
      const tick = (now, meta) => {
        if (!alive.current || aRef.current !== a || aDone.current) return;
        if (!step(meta.mediaTime)) a.requestVideoFrameCallback(tick);
      };
      a.requestVideoFrameCallback(tick);
    } else {
      const tick = () => {
        if (!alive.current || aRef.current !== a || aDone.current) return;
        if (!step(a.currentTime)) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, [finishA, playB]);

  const startA = useCallback(() => {
    const a = aRef.current;
    if (!a) return;
    a.muted = true;
    watchA();
    primeB();
    const p = a.play();
    if (p && p.then) {
      p.then(() => setNeedEnter(false)).catch((err) => {
        if (err && err.name === "NotAllowedError") setNeedEnter(true);
      });
    }
  }, [watchA, primeB]);

  useEffect(() => {
    // React does not write the muted attribute, and Safari wants it for autoplay.
    [aRef.current, bRef.current].forEach((v) => {
      if (!v) return;
      v.muted = true;
      v.defaultMuted = true;
      v.setAttribute("muted", "");
    });
    const img = new Image();
    img.onload = () => {
      if (!alive.current) return;
      seatImg.current = img;
      prepSeatBuffer();
    };
    // Without the seated picture the activities still open, with a plain fade.
    img.onerror = () => { seatImg.current = null; };
    img.src = assetBase + "seated-all-up.png";
    // The still picture is small. It is fetched now so it is ready the moment
    // the films cannot play, and for the rush into a button.
    const st = new Image();
    st.onload = () => { if (alive.current) stillImg.current = st; };
    st.onerror = () => { stillImg.current = null; };
    st.src = assetBase + films.still;
    if (!skipFilm) startA();
    return () => { img.onload = null; img.onerror = null; st.onload = null; st.onerror = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop waiting for the films: the menu shows over the still picture.
  const toStill = useCallback((reason) => {
    if (!alive.current || viewRef.current !== "film") return;
    setWhy(reason || "");
    [aRef.current, bRef.current].forEach((v) => { if (v) { try { v.pause(); } catch (e) { /* not started */ } } });
    setNeedEnter(false);
    setStill(true);
    setView("menu");
    setMenuEnter(true);
    setTimeout(() => { if (alive.current) setMenuEnter(false); }, 620);
  }, []);

  // The watch that keeps the films from ever blocking the app.
  useEffect(() => {
    if (still) return undefined;
    let last = "";
    let lastMove = performance.now();
    const check = () => {
      if (viewRef.current !== "film") return;
      const a = aRef.current;
      const b = bRef.current;
      const pos = (a ? a.currentTime : 0) + "|" + (b ? b.currentTime : 0);
      const now = performance.now();
      if (pos !== last) { last = pos; lastMove = now; }
      const online = typeof navigator === "undefined" || navigator.onLine !== false;
      const stalled = now - lastMove;
      if (filmFallback({ error: false, online, stalledMs: stalled })) toStill(online ? "no movement for " + Math.round(stalled / 1000) + " s" : "offline");
    };
    check();
    const id = setInterval(check, 250);
    return () => clearInterval(id);
  }, [still, toStill]);

  const onAEnded = () => finishA();

  const onBEnded = () => {
    setView("menu");
    setMenuEnter(true);
    setTimeout(() => { if (alive.current) setMenuEnter(false); }, 620);
  };

  const onMediaError = (e) => {
    const code = e && e.target && e.target.error ? e.target.error.code : "";
    if (filmFallback({ error: true, online: true, stalledMs: 0 })) toStill("media error " + code);
  };

  const enter = () => {
    setNeedEnter(false);
    if (aDone.current) maybeStartB();
    else startA(); // inside a tap, so both films are allowed to start
  };

  const resetFilm = () => {
    aDone.current = false;
    bStarted.current = false;
    priming.current = false;
    busy.current = false;
    setView("film");
    setMenuEnter(false);
    setBOn(false);
    setPicked(null);
    setFly(false);
    setSeatedOn(false);
    clearTimeout(stageTimer.current);
    setStageItem(null);
  };

  // Preview only (the real app passes no replayLabel).
  const replay = () => {
    resetFilm();
    if (still) {
      // The films were taken away for the still picture. Put them back first.
      setStill(false);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!alive.current) return;
        [aRef.current, bRef.current].forEach((v) => { if (v) { v.muted = true; v.defaultMuted = true; v.setAttribute("muted", ""); } });
        startA();
      }));
      return;
    }
    const a = aRef.current;
    const b = bRef.current;
    if (b) { b.pause(); if (b.parentNode) b.parentNode.classList.remove("is-on"); cueB(); }
    if (a) { try { a.currentTime = 0; } catch (e) { /* not seekable yet */ } }
    startA();
  };

  /* ---------- picking: fade, rush, land ---------- */

  const animate = (ms, draw) =>
    new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        if (!alive.current) { resolve(); return; }
        const t = Math.min(1, Math.max(0, (now - t0) / ms));
        draw(t);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });

  const land = (item) => {
    busy.current = false;
    clearTimeout(stageTimer.current);
    setStageItem(item);
    if (onPick) onPick(item);
  };

  // An item opened at once (skipFilm with initialItem) is reported like a pick.
  useEffect(() => {
    if (firstItem && onPick) onPick(firstItem);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = async (item) => {
    if (viewRef.current !== "menu" || busy.current) return;
    if (item.action) { item.action(); return; }
    busy.current = true;
    setPicked(item);

    const ready = !reducedMotion() && prepSeatBuffer();
    if (!ready) {
      // Reduced motion, or the seated picture is still loading: plain crossfade.
      setSeatedInstant(false);
      setSeatedOn(true);
      setView("seated");
      land(item);
      return;
    }

    const g = geo.current;
    const b = bufs.current;
    const { W, H, sc } = b;
    const el = btnRefs.current[item.id];
    const r = el ? el.getBoundingClientRect() : { left: g.vw / 2, top: g.vh / 3, width: 0, height: 0 };
    const cx = (r.left + r.width / 2) * sc;
    const cy = (r.top + r.height / 2) * sc;

    // Copy the held last frame, exactly where the film shows it.
    const hc = b.held.getContext("2d");
    hc.fillStyle = BG;
    hc.fillRect(0, 0, W, H);
    const heldFrame = still ? stillImg.current : bRef.current;
    if (heldFrame) {
      try { hc.drawImage(heldFrame, g.fx * sc, g.fy * sc, g.fw * sc, g.fh * sc); } catch (e) { /* keep the dark fill */ }
    }

    setView("rush");
    await wait(FADE_MS);
    if (!alive.current) return;

    const cv = canvasRef.current;
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(b.held, 0, 0);
    cv.style.display = "block";
    setFly(true);

    // 1. Accelerate into the button.
    await animate(RUSH_MS, (t) => {
      const e = t * t;
      const scale = Math.pow(9, Math.pow(t, 1.7));
      drawZoom(ctx, b.held, cx, cy, scale, 0.03 + 0.5 * e, 8);
      drawBloom(ctx, W, H, cx, cy, 0.8 * e, 0.56 * e * e);
    });
    if (!alive.current) return;

    // 2. The swap hides at the brightest point, then the seated view settles sharp.
    setSeatedInstant(true);
    setSeatedOn(true);
    const mx = W / 2;
    const my = H / 2;
    await animate(SETTLE_MS, (t) => {
      const u = 1 - Math.pow(1 - t, 3);
      const left = 1 - u;
      drawZoom(ctx, b.seat, mx, my, 1.14 - 0.14 * u, 0.2 * left, 6);
      if (left > 0.004) {
        const k = 1.14 - 0.14 * u;
        ctx.globalAlpha = Math.pow(left, 1.3);
        ctx.setTransform(k, 0, 0, k, mx - mx * k, my - my * k);
        ctx.drawImage(b.low, 0, 0, W, H);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
      }
      drawBloom(ctx, W, H, mx, my, 0.5 * left * left, 0.56 * Math.pow(left, 2.2));
    });
    if (!alive.current) return;

    setView("seated");
    setFly(false);
    requestAnimationFrame(() => requestAnimationFrame(() => { cv.style.display = "none"; }));
    land(item);
  };

  const back = () => {
    setSeatedInstant(false);
    setSeatedOn(false);
    setMenuEnter(false);
    setView("menu");
    // Keep the stage content mounted while it fades out with the seated picture.
    clearTimeout(stageTimer.current);
    stageTimer.current = setTimeout(() => { if (alive.current) setStageItem(null); }, 360);
    if (onMenu) onMenu();
  };

  // Let the app open an activity, or return to the menu, from outside (an
  // address change, for example). Only from the menu or a seated activity.
  const openNow = (id) => {
    const item = items.find((it) => it.id === id && !it.action);
    if (!item || busy.current || viewRef.current === "film" || viewRef.current === "rush") return false;
    clearTimeout(stageTimer.current);
    setPicked(item);
    setSeatedInstant(false);
    setSeatedOn(true);
    setView("seated");
    land(item);
    return true;
  };
  if (control) control.current = { open: openNow, menu: () => { if (viewRef.current === "seated") back(); } };

  // Move keyboard focus with the view.
  const lastView = useRef(view);
  useEffect(() => {
    const was = lastView.current;
    lastView.current = view;
    if (view === "seated" && slotRef.current) {
      const btn = slotRef.current.querySelector("button");
      if (btn) btn.focus({ preventScroll: true });
    } else if (view === "menu" && was === "seated" && picked) {
      const btn = btnRefs.current[picked.id];
      if (btn) btn.focus({ preventScroll: true });
    }
  }, [view, picked]);

  /* ---------- a shallow arc across two balanced rows ---------- */

  const split = Math.floor(items.length / 2);
  const arcOf = (i) => {
    const top = i < split;
    const m = top ? split : items.length - split;
    const j = top ? i : i - split;
    const half = (m - 1) / 2 || 1;
    const d = (j - (m - 1) / 2) / half;
    return Math.round(d * d * (top ? 5 : 9));
  };

  const hudClass =
    "imo-hud" +
    (view === "menu" ? " is-on" : "") +
    (menuEnter && view === "menu" ? " is-enter" : "") +
    (view === "rush" ? " is-leaving" : "");

  return (
    <div className="imo-root" ref={rootRef} data-view={view}>
      <div className="imo-frame" ref={frameRef}>
        {still ? (
          <img className="imo-still" src={assetBase + films.still} alt="" aria-hidden="true" draggable={false} />
        ) : (
        <>
        <video
          ref={aRef}
          className="imo-video"
          src={assetBase + films.arrival}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          aria-hidden="true"
          onEnded={onAEnded}
          onError={onMediaError}
        />
        <div className={"imo-carry" + (bOn ? " is-on" : "")}>
        <video
          ref={bRef}
          className="imo-video imo-video-b"
          src={assetBase + films.walk}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          aria-hidden="true"
          onLoadedData={cueB}
          onCanPlay={maybeStartB}
          onSeeked={maybeStartB}
          onEnded={onBEnded}
          onError={onMediaError}
        />
        </div>
        </>
        )}
      </div>

      <div className={"imo-seated" + (seatedOn ? " is-on" : "") + (seatedInstant ? " is-instant" : "")}>
        <img
          src={assetBase + "seated-all-up.png"}
          alt={seatedOn ? "Seated at the piano with all 88 keys in view" : ""}
          draggable={false}
        />
      </div>

      <canvas ref={canvasRef} className="imo-rush" aria-hidden="true" />

      <nav className={hudClass} ref={hudRef} aria-label="Choose an activity">
        {items.map((it, i) => (
          <Fragment key={it.id}>
            {i === split && <span className="imo-break" aria-hidden="true" />}
            <span
              className={"imo-slot" + (picked && picked.id === it.id ? " is-picked" : "") + (fly ? " is-fly" : "")}
              style={{ "--i": i, "--arc": arcOf(i) + "px" }}
            >
              <button
                type="button"
                className={"imo-btn" + (it.action ? " imo-btn-more" : "")}
                ref={(el) => { btnRefs.current[it.id] = el; }}
                onClick={() => pick(it)}
              >
                <HudIcon name={it.icon} />
                <span lang={it.lang}>{it.label}</span>
              </button>
            </span>
          </Fragment>
        ))}
      </nav>

      {replayLabel && (
        <button type="button" className={"imo-replay" + (view === "menu" ? " is-on" : "")} onClick={replay}>
          {replayLabel}
        </button>
      )}

      {menuExtras && (
        <div className={"imo-extras" + (view === "menu" ? " is-on" : "")}>{menuExtras}</div>
      )}
      {menuLeft && (
        <div className={"imo-extras imo-extras-left" + (view === "menu" ? " is-on" : "")}>{menuLeft}</div>
      )}
      {menuNote && (
        <div className={"imo-note" + (view === "menu" ? " is-on" : "")}>{menuNote}</div>
      )}

      <div className={"imo-seat-slot" + (view === "seated" ? " is-on" : "")} ref={slotRef} data-compact={compact}>
        {picked && renderSeated ? renderSeated(picked, back) : null}
      </div>

      <div className={"imo-stage" + (view === "seated" ? " is-on" : "")}>
        {stageItem && seat && renderStage ? renderStage(stageItem, back, seat) : null}
      </div>

      {needEnter && view === "film" && (
        <div className="imo-center">
          <button type="button" className="imo-btn imo-enter" onClick={enter} autoFocus>Enter</button>
        </div>
      )}
      {FILM_DEBUG && <FilmDebug aRef={aRef} bRef={bRef} view={view} still={still} why={why} needEnter={needEnter} skipFilm={skipFilm} />}
    </div>
  );
}
