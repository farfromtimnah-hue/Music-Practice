import { noLog } from "./previewGuard.js"; // must stay first: keeps the preview away from saved student data
import React, { Suspense, lazy, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import Opening from "./Opening.jsx";
import { ROLES, TEACHER_GROUPS, studentMenu } from "./menuItems.js";
import RoleSwitch from "./RoleSwitch.jsx";
import { SheetLoading } from "./Sheet.jsx";
import CircleGame from "./CircleGame.jsx";
import PracticeGame from "./PracticeGame.jsx";
import NotasGame from "./NotasGame.jsx";
import CircleGames from "./CircleGames.jsx";
import LookupGame from "./LookupGame.jsx";
import PreviewKeyGame from "./PreviewKeyGame.jsx";

const SEATED_SRC = import.meta.env.BASE_URL + "immersive/seated-all-up.png";

// Short question and answer activities: over the seated picture, keys uncovered.
const SEATED = {
  circleFill: CircleGame, practice: PracticeGame, ptNotes: NotasGame,
  circleGames: CircleGames, lookup: LookupGame, previewKey: PreviewKeyGame,
};
// Dense tools: a calm dark sheet over the blurred room. Loaded when first opened.
const SHEETS = {
  songbook: lazy(() => import("./sheets/SongbookSheet.jsx")),
  keyboardStudio: lazy(() => import("./sheets/KeyboardSheet.jsx")),
  tuner: lazy(() => import("./sheets/TunerSheet.jsx")),
  chords: lazy(() => import("./sheets/ChordsSheet.jsx")),
  bass: lazy(() => import("./sheets/BassSheet.jsx")),
  cutCapo: lazy(() => import("./sheets/CutCapoSheet.jsx")),
  openVoicings: lazy(() => import("./sheets/OpenVoicingsSheet.jsx")),
  richVoicings: lazy(() => import("./sheets/RichVoicingsSheet.jsx")),
};

// Preview help only: immersive.html?key=Eb makes the first Start Practice round
// use that key, and ?as=teacher (or guitar, bass, keys) picks the starting view.
const QUERY = new URLSearchParams(window.location.search);
const FIRST_KEY = QUERY.get("key");
const FIRST_ROLE = ROLES.some((r) => r.id === QUERY.get("as")) ? QUERY.get("as") : "keys";
// Test aid: ?plain=1 renders the Songbook outside the sheet (see SongbookSheet.jsx).
const PLAIN = QUERY.get("plain") === "1";

// Local preview only. Nothing here signs in, and nothing is saved for a student.
function Preview() {
  const [roleId, setRoleId] = useState(FIRST_ROLE);
  const [group, setGroup] = useState(0);
  const [lockedKey, setLockedKey] = useState(null); // the teacher's key lock, kept while the page is open
  const role = ROLES.find((r) => r.id === roleId);

  const items = useMemo(() => {
    if (!role.teacher) return studentMenu(role.instrument);
    const next = (group + 1) % TEACHER_GROUPS.length;
    return [
      ...TEACHER_GROUPS[group].items,
      { id: "nextGroup", label: "Next: " + TEACHER_GROUPS[next].title, icon: "more", action: () => setGroup(next) },
    ];
  }, [role, group]);

  return (
    <Opening
      items={items}
      onPick={() => {}}
      replayLabel="Replay opening (preview only)"
      menuExtras={<RoleSwitch role={roleId} onChange={(id) => { setRoleId(id); setGroup(0); setLockedKey(null); }} />}
      renderStage={(item, back, rect) => {
        const Game = SEATED[item.id];
        if (Game) {
          // Only the teacher's Preview This Key knows about the key lock.
          const lock = item.id === "previewKey" ? { lockedKey, onLock: setLockedKey } : null;
          return <Game rect={rect} seatedSrc={SEATED_SRC} onBack={back} firstKey={FIRST_KEY} onLog={noLog} studentName="preview" {...lock} />;
        }
        const Tool = SHEETS[item.id];
        if (Tool) {
          return (
            <Suspense fallback={<SheetLoading title={item.label} onBack={back} seatedSrc={SEATED_SRC} />}>
              <Tool rect={rect} seatedSrc={SEATED_SRC} onBack={back} role={role} onLog={noLog} plain={PLAIN} />
            </Suspense>
          );
        }
        return null;
      }}
      renderSeated={(item, back) => (SEATED[item.id] || SHEETS[item.id]) ? null : (
        <div className="imo-card imo-seat-card" role="status">
          <p><span lang={item.lang}>{item.label}</span> is not connected to this preview yet.</p>
          <button type="button" className="imo-btn imo-btn-small" onClick={back}>Back to menu</button>
        </div>
      )}
    />
  );
}

createRoot(document.getElementById("immersive-root")).render(<Preview />);
