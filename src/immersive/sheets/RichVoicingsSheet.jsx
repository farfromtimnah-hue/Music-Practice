import Sheet from "../Sheet.jsx";
import RichVoicingsStudio from "../../pianovoicings/RichVoicingsStudio.jsx";
import "./studios.css";
import "./richvoicings.css";

// The teacher's Rich Voicings Piano Studio, opened in the dark sheet. The module is used as it is;
// its look comes from studios.css (shared by the three studios) and richvoicings.css.
export default function RichVoicingsSheet({ onBack, seatedSrc }) {
  return (
    <Sheet title="Rich Voicings Piano Studio" name="richvoicings" wide onBack={onBack} seatedSrc={seatedSrc}>
      {(leave) => (
        <div className="stu">
          <RichVoicingsStudio onBack={leave} />
        </div>
      )}
    </Sheet>
  );
}
