import Sheet from "../Sheet.jsx";
import KeyboardStudio from "../../keyboard/KeyboardStudio.jsx";
import "./keyboard.css";

// Keyboard Studio, as the live app shows it, inside the dark sheet.
// onLog is the studio's log callback. The real app passes today's logger; the
// preview page passes one that does nothing.
export default function KeyboardSheet({ onBack, seatedSrc, onLog }) {
  return (
    <Sheet title="Keyboard Studio" name="keyboard" onBack={onBack} seatedSrc={seatedSrc}>
      {(leave) => <KeyboardStudio onBack={leave} onLog={onLog} />}
    </Sheet>
  );
}
