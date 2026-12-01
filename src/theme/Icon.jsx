// Full colour rounded square icons, one drawing style. Decoration only:
// every icon sits beside its written name.
const G = {
  songbook:   ["#e3bd62", "#a97c25", <path d="M12 14c4-2 8-2 12 1 4-3 8-3 12-1v20c-4-2-8-2-12 1-4-3-8-3-12-1zM24 15v20" />],
  practice:   ["#7fc79a", "#2f7d55", <path d="M19 14l16 10-16 10z" />],
  fill:       ["#82b7e0", "#2f6797", <><circle cx="24" cy="24" r="12" strokeDasharray="5 4.4" /><circle cx="24" cy="12" r="2.5" /></>],
  games:      ["#c3a1e0", "#71489a", <><circle cx="24" cy="24" r="12" /><circle cx="24" cy="24" r="4" /><path d="M24 12v8M34 30l-6.5-4M14 30l6.5-4" /></>],
  lookup:     ["#8fd0cf", "#2c7a7e", <><circle cx="21" cy="21" r="9" /><path d="M28 28l8 8" /></>],
  notes:      ["#f0a58a", "#b4533a", <><path d="M19 32V15l15-3v17" /><circle cx="15.5" cy="32" r="3.5" /><circle cx="30.5" cy="29" r="3.5" /></>],
  chords:     ["#e9a0b4", "#a2465f", <><path d="M14 13v22M24 13v22M34 13v22M14 13h20M14 24h20M14 35h20" /><circle cx="19" cy="18.5" r="2.5" /><circle cx="29" cy="29.5" r="2.5" /></>],
  bass:       ["#9aa8ea", "#44539f", <><path d="M12 16h24M12 22h24M12 28h24M12 34h24" /><circle cx="28" cy="22" r="3" /></>],
  keys:       ["#e9e2d2", "#8d8472", <><rect x="12" y="14" width="24" height="20" rx="2" /><path d="M20 25v9M28 25v9M20 14v11M28 14v11" strokeWidth="3.5" /></>],
  tuner:      ["#a9d37a", "#557f28", <><path d="M12 31a12 12 0 0124 0" /><path d="M24 31l7-12" /><circle cx="24" cy="31" r="2.5" /></>],
  capo:       ["#d8a56f", "#855327", <><path d="M13 14v20M20 14v20M28 14v20M35 14v20" /><path d="M11 22h19" strokeWidth="5" /></>],
  open:       ["#f2cf7a", "#b0782a", <><circle cx="17" cy="18" r="5" /><circle cx="31" cy="18" r="5" /><circle cx="24" cy="31" r="5" /></>],
  voicings:   ["#b9c4d6", "#55627c", <path d="M14 34V22M21 34V14M28 34V19M35 34V26" strokeWidth="3.5" />],
  students:   ["#a8bfae", "#4f6e5b", <><circle cx="24" cy="18" r="6" /><path d="M13 35c1-7 6-10 11-10s10 3 11 10" /></>],
};

export default function Icon({ name }) {
  const [a, b, shape] = G[name];
  const id = "ic-" + name;
  return (
    <svg className="ico" viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <rect width="48" height="48" rx="12" fill={`url(#${id})`} />
      <g fill="none" stroke="#fffaf0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{shape}</g>
    </svg>
  );
}
