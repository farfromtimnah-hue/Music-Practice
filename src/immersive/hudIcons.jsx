// One color line icons for the heads up menu. The shapes are copied from
// src/theme/Icon.jsx and drawn with the current text color only.
const SHAPES = {
  songbook: <path d="M12 14c4-2 8-2 12 1 4-3 8-3 12-1v20c-4-2-8-2-12 1-4-3-8-3-12-1zM24 15v20" />,
  practice: <path d="M19 14l16 10-16 10z" />,
  fill: <><circle cx="24" cy="24" r="12" strokeDasharray="5 4.4" /><circle cx="24" cy="12" r="2.5" /></>,
  games: <><circle cx="24" cy="24" r="12" /><circle cx="24" cy="24" r="4" /><path d="M24 12v8M34 30l-6.5-4M14 30l6.5-4" /></>,
  lookup: <><circle cx="21" cy="21" r="9" /><path d="M28 28l8 8" /></>,
  notes: <><path d="M19 32V15l15-3v17" /><circle cx="15.5" cy="32" r="3.5" /><circle cx="30.5" cy="29" r="3.5" /></>,
  chords: <><path d="M14 13v22M24 13v22M34 13v22M14 13h20M14 24h20M14 35h20" /><circle cx="19" cy="18.5" r="2.5" /><circle cx="29" cy="29.5" r="2.5" /></>,
  bass: <><path d="M12 16h24M12 22h24M12 28h24M12 34h24" /><circle cx="28" cy="22" r="3" /></>,
  tuner: <><path d="M12 31a12 12 0 0124 0" /><path d="M24 31l7-12" /><circle cx="24" cy="31" r="2.5" /></>,
  capo: <><path d="M13 14v20M20 14v20M28 14v20M35 14v20" /><path d="M11 22h19" strokeWidth="5" /></>,
  open: <><circle cx="17" cy="18" r="5" /><circle cx="31" cy="18" r="5" /><circle cx="24" cy="31" r="5" /></>,
  voicings: <path d="M14 34V22M21 34V14M28 34V19M35 34V26" strokeWidth="3.5" />,
  students: <><circle cx="24" cy="18" r="6" /><path d="M13 35c1-7 6-10 11-10s10 3 11 10" /></>,
  more: <path d="M14 24h20M27 16l8 8-8 8" />,
  keys: <><rect x="12" y="14" width="24" height="20" rx="2" /><path d="M20 25v9M28 25v9M20 14v11M28 14v11" strokeWidth="3.5" /></>,
};

export default function HudIcon({ name }) {
  return (
    <svg className="imo-ico" viewBox="8 8 32 32" aria-hidden="true" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {SHAPES[name] || null}
    </svg>
  );
}
