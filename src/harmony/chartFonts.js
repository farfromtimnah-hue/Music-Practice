// The Songbook chart is set in Oswald and Source Sans 3. Today's app loads
// them from Google Fonts when it starts (the same address, in src/App.jsx),
// and uses them on every screen, so they are always on the device before a
// chart is fitted to the screen. The new screens use Lexend instead, so this
// fetches the two chart fonts quietly at start: a chart is then fitted with
// the same fonts as today, from the first one opened. It never holds up the
// first screen, and offline it simply does nothing (the service worker serves
// the saved copies).
export const CHART_FONTS_URL = "https://fonts.googleapis.com/css2?family=Oswald:wght@400;600;700&family=Source+Sans+3:wght@300;400;600;700&display=swap";
const FACES = ['400 16px "Oswald"', '600 16px "Oswald"', '700 16px "Oswald"', '300 16px "Source Sans 3"', '400 16px "Source Sans 3"', '600 16px "Source Sans 3"', '700 16px "Source Sans 3"'];

export function warmChartFonts() {
  if (typeof document === "undefined" || document.getElementById("chart-fonts")) return;
  const link = document.createElement("link");
  link.id = "chart-fonts";
  link.rel = "stylesheet";
  link.href = CHART_FONTS_URL;
  link.onload = () => {
    if (!document.fonts || !document.fonts.load) return;
    FACES.forEach((f) => { document.fonts.load(f).catch(() => { /* that one font stays on its fallback, as it would today with no connection */ }); });
  };
  document.head.appendChild(link);
}
