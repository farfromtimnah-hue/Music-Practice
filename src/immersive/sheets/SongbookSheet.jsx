import { createPortal } from "react-dom";
import Sheet from "../Sheet.jsx";
import Songbook from "../../songbook/Songbook.jsx";
import { useEffect } from "react";
import { warmChartFonts } from "../../harmony/chartFonts.js";
import "./songbook.css";

// services: the signed in student's Planning Center services. With none (the
// teacher, or the signed out preview) the Songbook falls back to its first service.
// onKeepAlive: lets an open chart hold off the 15 minute lock, as today.
const NO_SERVICES = [];
const noKeepAlive = () => {};

// plain: a test aid of the preview page only (immersive.html?plain=1). It
// renders the same Songbook straight into the page, outside the sheet, so a
// test can compare the chart against an untouched render at the same size.
export default function SongbookSheet({ onBack, seatedSrc, role, services = NO_SERVICES, onKeepAlive = noKeepAlive, plain = false }) {
  const teacher = !!(role && role.teacher);
  const instrument = teacher ? "guitar" : (role && role.instrument);
  // The chart's two fonts, as today's app loads them. Fetched quietly: with
  // no connection the Songbook opens all the same.
  useEffect(() => { warmChartFonts(); }, []);
  if (plain) {
    return createPortal(
      <Songbook isTeacher={teacher} instrument={instrument} services={services}
        onKeepAlive={onKeepAlive} onBack={onBack} />,
      document.body
    );
  }
  return (
    <Sheet title="Songbook" name="songbook" onBack={onBack} seatedSrc={seatedSrc}>
      {(leave) => (
        <Songbook isTeacher={teacher} instrument={instrument} services={services}
          onKeepAlive={onKeepAlive} onBack={leave} />
      )}
    </Sheet>
  );
}
