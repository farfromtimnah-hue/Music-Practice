import Sheet from "../Sheet.jsx";
import OpenVoicingsStudio from "../../openvoicings/OpenVoicingsStudio.jsx";
import "./studios.css";
import "./openvoicings.css";

// The teacher's Open Voicings Studio, opened in the dark sheet. The module is used as it is;
// its look comes from studios.css (shared by the three studios) and openvoicings.css.
export default function OpenVoicingsSheet({ onBack, seatedSrc }) {
  return (
    <Sheet title="Open Voicings Studio" name="openvoicings" wide onBack={onBack} seatedSrc={seatedSrc}>
      {(leave) => (
        <div className="stu">
          <OpenVoicingsStudio onBack={leave} />
        </div>
      )}
    </Sheet>
  );
}
