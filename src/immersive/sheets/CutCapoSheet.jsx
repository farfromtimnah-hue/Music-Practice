import Sheet from "../Sheet.jsx";
import CutCapoStudio from "../../cutcapo/CutCapoStudio.jsx";
import "./studios.css";
import "./cutcapo.css";

// The teacher's Cut Capo Studio, opened in the dark sheet. The module is used as it is;
// its look comes from studios.css (shared by the three studios) and cutcapo.css.
export default function CutCapoSheet({ onBack, seatedSrc }) {
  return (
    <Sheet title="Cut Capo Studio" name="cutcapo" wide onBack={onBack} seatedSrc={seatedSrc}>
      {(leave) => (
        <div className="stu">
          <CutCapoStudio onBack={leave} />
        </div>
      )}
    </Sheet>
  );
}
