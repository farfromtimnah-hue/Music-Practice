import { menuCorners } from "./flow.js";
import { INSTRUMENT_LABEL, STYLE_LABEL } from "./session.js";

// The quiet line at the bottom middle of the menu: who is signed in.
export function WhoNote({ teacher, name, instrument, style }) {
  if (teacher) return <div className="imo-who" data-hy="who"><b>Teacher</b><span>Teacher Mode</span></div>;
  return (
    <div className="imo-who" data-hy="who">
      <b>{name}</b>
      {INSTRUMENT_LABEL[instrument] && <span>{INSTRUMENT_LABEL[instrument]}</span>}
      {STYLE_LABEL[style] && <i>{STYLE_LABEL[style]}</i>}
    </div>
  );
}

// The buttons in the menu's bottom corners. Which ones show is a rule in flow.js.
export function cornerButtons({ teacher, onSignOut, onChangeStyle }) {
  const show = menuCorners({ teacher });
  return {
    left: show.includes("signOut") ? <button type="button" className="imo-quiet" onClick={onSignOut}>Sign out</button> : null,
    right: show.includes("changeStyle") ? <button type="button" className="imo-quiet" onClick={onChangeStyle}>Change Learning Style</button> : null,
  };
}
