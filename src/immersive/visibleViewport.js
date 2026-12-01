// Sizes a full screen element to the part of the page the browser really
// shows. On a phone held sideways in Safari, the address bar and tab bar cover
// part of the page, and a plain "fill the window" box runs under them. The
// visual viewport is the visible part. "onChange" runs after every resize.
// Returns a function that stops watching.
export function fitToVisibleViewport(el, onChange) {
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  if (!el || !vv) return () => {};
  const fit = () => {
    // While the page is pinched in, leave the box alone: the person is looking closer.
    if (Math.abs(vv.scale - 1) < 0.01) {
      el.style.left = vv.offsetLeft + "px";
      el.style.top = vv.offsetTop + "px";
      el.style.width = vv.width + "px";
      el.style.height = vv.height + "px";
      el.style.right = "auto";
      el.style.bottom = "auto";
    }
    if (onChange) onChange();
  };
  fit();
  vv.addEventListener("resize", fit);
  vv.addEventListener("scroll", fit);
  return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
}
