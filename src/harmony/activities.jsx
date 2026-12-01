import { Component, Suspense, lazy } from "react";
import Sheet, { SheetLoading } from "../immersive/Sheet.jsx";
import CircleGame from "../immersive/CircleGame.jsx";
import PracticeGame from "../immersive/PracticeGame.jsx";
import NotasGame from "../immersive/NotasGame.jsx";
import CircleGames from "../immersive/CircleGames.jsx";
import LookupGame from "../immersive/LookupGame.jsx";
import PreviewKeyGame from "../immersive/PreviewKeyGame.jsx";

export const SEATED_SRC = import.meta.env.BASE_URL + "immersive/seated-all-up.png";

// Short question and answer activities: over the seated picture, keys uncovered.
const SEATED = {
  circleFill: CircleGame, practice: PracticeGame, ptNotes: NotasGame,
  circleGames: CircleGames, lookup: LookupGame, previewKey: PreviewKeyGame,
};
// Dense tools: a calm dark sheet over the blurred room. Loaded when first opened.
const SHEETS = {
  songbook: lazy(() => import("../immersive/sheets/SongbookSheet.jsx")),
  keyboardStudio: lazy(() => import("../immersive/sheets/KeyboardSheet.jsx")),
  tuner: lazy(() => import("../immersive/sheets/TunerSheet.jsx")),
  chords: lazy(() => import("../immersive/sheets/ChordsSheet.jsx")),
  bass: lazy(() => import("../immersive/sheets/BassSheet.jsx")),
  cutCapo: lazy(() => import("../immersive/sheets/CutCapoSheet.jsx")),
  openVoicings: lazy(() => import("../immersive/sheets/OpenVoicingsSheet.jsx")),
  richVoicings: lazy(() => import("../immersive/sheets/RichVoicingsSheet.jsx")),
  students: lazy(() => import("./StudentsSheet.jsx")),
};

// If a tool's code cannot be loaded (no connection, and it was never saved on
// this device), only that tool shows a short message. The menu and everything
// else carry on.
class ToolGuard extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Sheet title={this.props.title} onBack={this.props.onBack} seatedSrc={SEATED_SRC}>
        <p className="hx-text" role="alert" data-hy="tool-failed">This did not load. Check the connection, then go back and try again.</p>
      </Sheet>
    );
  }
}

/* Draws one activity. Everything it is given is the signed in person's real
   data, and every log line goes to today's logger.
   ctx = { teacher, instrument, services, log, ptLog, who, lockedKey, onLock,
           keepAlive, locked, onRosterChange, onSignOut } */
export function renderActivity(item, back, rect, ctx) {
  // While the screen is locked the Tuner is taken away, so the microphone
  // is let go. It comes back when the same person signs in again.
  if (ctx.locked && item.id === "tuner") return null;

  const Game = SEATED[item.id];
  if (Game) {
    const extra = item.id === "previewKey" ? { lockedKey: ctx.lockedKey, onLock: ctx.onLock } : null;
    const log = item.id === "ptNotes" ? ctx.ptLog : ctx.log;
    return <Game rect={rect} seatedSrc={SEATED_SRC} onBack={back} onLog={log} studentName={ctx.who} {...extra} />;
  }
  const Tool = SHEETS[item.id];
  if (!Tool) return null;
  const role = { teacher: ctx.teacher, instrument: ctx.teacher ? "guitar" : ctx.instrument };
  return (
    <ToolGuard key={item.id} title={item.label} onBack={back}>
    <Suspense fallback={<SheetLoading title={item.label} onBack={back} seatedSrc={SEATED_SRC} />}>
      <Tool rect={rect} seatedSrc={SEATED_SRC} onBack={back} role={role} onLog={ctx.log}
        services={ctx.services} onKeepAlive={ctx.keepAlive}
        onRosterChange={ctx.onRosterChange} onSignOut={ctx.onSignOut} />
    </Suspense>
    </ToolGuard>
  );
}
