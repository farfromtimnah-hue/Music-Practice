// Liquid glass, shared by every game in the preview. Plain canvas work, no React.
// Moved here from CircleGame.jsx. The steps and numbers are unchanged; the only
// difference is that the shape is passed in, so a panel can use the same glass
// as the circle band.
//
// A shape is a function draw(ctx, grow, style). It draws the shape in 1600 by
// 900 units, made "grow" units bigger on every edge, in the given style.
import { GEO } from "./circleOrder.js";

function boxBlur(px, w, h, r, passes) {
  const a = new Float32Array(px);
  const b = new Float32Array(px.length);
  const win = 2 * r + 1;
  const line = (src, dst, start, stride, n) => {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += src[start + Math.min(n - 1, Math.max(0, i)) * stride + c];
      for (let i = 0; i < n; i++) {
        dst[start + i * stride + c] = sum / win;
        sum += src[start + Math.min(n - 1, i + r + 1) * stride + c] - src[start + Math.max(0, i - r) * stride + c];
      }
    }
  };
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) line(a, b, y * w * 4, 4, w);
    for (let x = 0; x < w; x++) line(b, a, x * 4, w * 4, h);
  }
  for (let i = 0; i < px.length; i++) px[i] = a[i];
}

export function mk(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// The room behind the band: blurred, more saturated, darkened. Small on purpose,
// a blurred picture needs few pixels and this keeps it quick on an iPad.
export function makeRoom(img) {
  const lw = 480, lh = 270;
  const low = mk(lw, lh);
  const c = low.getContext("2d", { willReadFrequently: true });
  c.drawImage(img, 0, 0, lw, lh);
  const d = c.getImageData(0, 0, lw, lh);
  const px = d.data;
  boxBlur(px, lw, lh, 4, 3);               // about blur(14px) at 1600 wide
  const s = 1.7, br = 0.64;                // saturate(1.7) brightness(.64)
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    px[i] = ((0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b) * br;
    px[i + 1] = ((0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b) * br;
    px[i + 2] = ((0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b) * br;
  }
  c.putImageData(d, 0, 0);
  return low;
}

export function makeShadow(draw) {
  const lw = 480, lh = 270, k = lw / GEO.w;
  const low = mk(lw, lh);
  const c = low.getContext("2d", { willReadFrequently: true });
  c.setTransform(k, 0, 0, k, 0, 10 * k);
  draw(c, 0, "#05050a");
  c.setTransform(1, 0, 0, 1, 0, 0);
  const d = c.getImageData(0, 0, lw, lh);
  boxBlur(d.data, lw, lh, 3, 3);           // about blur(12px)
  c.putImageData(d, 0, 0);
  return low;
}

// region: the part of the picture the canvas covers. lit: the rim gradient line.
// keysClear: the shadow fades out above this line, so no key is ever dimmed.
// veil: optional dark wash over the glass, for panels that carry sentences.
export function paintGlass(canvas, { room, shadow, draw, k, region, lit, keysClear, veil }) {
  const W = Math.round(region.w * k);
  const H = Math.round(region.h * k);
  canvas.width = W;
  canvas.height = H;
  const o = canvas.getContext("2d");
  const tmp = mk(W, H);
  const t = tmp.getContext("2d");
  const design = (ctx) => ctx.setTransform(k, 0, 0, k, -region.x * k, -region.y * k);
  const plain = (ctx) => ctx.setTransform(1, 0, 0, 1, 0, 0);

  // soft shadow, only outside the shape
  design(o);
  o.globalAlpha = 0.4;
  o.drawImage(shadow, 0, 0, GEO.w, GEO.h);
  o.globalAlpha = 1;
  o.globalCompositeOperation = "destination-out";
  const keep = o.createLinearGradient(0, keysClear - 26, 0, keysClear);
  keep.addColorStop(0, "rgba(0,0,0,0)");
  keep.addColorStop(1, "rgba(0,0,0,1)");
  o.fillStyle = keep;
  o.fillRect(0, keysClear - 26, GEO.w, GEO.h);
  draw(o, 0, "#000");
  o.globalCompositeOperation = "source-over";

  // the room, cut to the shape
  design(t);
  t.imageSmoothingQuality = "high";
  t.drawImage(room, 0, 0, GEO.w, GEO.h);
  t.globalCompositeOperation = "destination-in";
  draw(t, 0, "#000");
  t.globalCompositeOperation = "source-over";
  plain(o);
  o.drawImage(tmp, 0, 0);

  // faint lift
  design(o);
  draw(o, 0, "rgba(255,255,255,0.07)");
  if (veil) draw(o, 0, veil);

  // thin lit rim
  plain(t);
  t.clearRect(0, 0, W, H);
  design(t);
  const rim = Math.max(1.7, 1.1 / k);
  draw(t, 0.5, "#fff");
  t.globalCompositeOperation = "destination-out";
  draw(t, 0.5 - rim, "#000");
  t.globalCompositeOperation = "source-in";
  const g = t.createLinearGradient(lit[0], lit[1], lit[2], lit[3]);
  g.addColorStop(0, "rgba(255,255,255,0.85)");
  g.addColorStop(0.45, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0.55)");
  t.fillStyle = g;
  t.fillRect(0, 0, GEO.w, GEO.h);
  t.globalCompositeOperation = "source-over";
  plain(o);
  o.drawImage(tmp, 0, 0);
}

// One blurred room per picture and one shadow per shape, shared between games.
const rooms = new WeakMap();
const shadows = new Map();
export function glassParts(img, draw) {
  if (!rooms.has(img)) rooms.set(img, makeRoom(img));
  if (!shadows.has(draw)) shadows.set(draw, makeShadow(draw));
  return { room: rooms.get(img), shadow: shadows.get(draw) };
}

// A rounded rectangle shape for panels.
export function panelShape({ x, y, w, h, r }) {
  return (ctx, grow, style) => {
    const X = x - grow, Y = y - grow, Wd = w + 2 * grow, Ht = h + 2 * grow, R = Math.max(0, r + grow);
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.moveTo(X + R, Y);
    ctx.arcTo(X + Wd, Y, X + Wd, Y + Ht, R);
    ctx.arcTo(X + Wd, Y + Ht, X, Y + Ht, R);
    ctx.arcTo(X, Y + Ht, X, Y, R);
    ctx.arcTo(X, Y, X + Wd, Y, R);
    ctx.closePath();
    ctx.fill();
  };
}
