import {
  FB, STRING_LABELS, FB_MARKER_FRETS, BASS_STRINGS, BASS_MARKER_FRETS, BASS_FRETS, BG,
} from "../fretData.js";

/* The guitar chord diagram, the tappable guitar fretboard and the bass
   fretboard. Same geometry and behaviour as the drawings in src/App.jsx (which
   are not exported, so they are redrawn here); only the colours and lettering
   are the preview's. Colours are in frets.css. */

const fbStringY = (s) => FB.marginTop + s * FB.stringGap;
const fbNutX = FB.marginLeft;
const fbBoardH = FB.marginTop + 5 * FB.stringGap + FB.marginBottom;
const fbMarkerY = (fbStringY(2) + fbStringY(3)) / 2;

const Markers = ({ frets, dotX }) => frets.map((f) => <circle key={"m" + f} cx={dotX(f)} cy={fbMarkerY} r="5" className="fr-inlay" />);

const StringNames = () => STRING_LABELS.map((l, s) => (
  <text key={"l" + s} x={14} y={fbStringY(s) + 5} textAnchor="middle" className="fr-label">{l}</text>
));

export function ChordDiagram({ chord }) {
  const { fretGap, dotR: R } = FB;
  const COLS = 5;
  const nutX = fbNutX;
  const y0 = fbStringY(0), y1 = fbStringY(5);
  const used = chord.frets.filter((f) => f > 0);
  const maxFret = used.length ? Math.max(...used) : 1;
  const minFret = used.length ? Math.min(...used) : 1;
  const baseFret = maxFret <= COLS ? 1 : minFret;
  const dotX = (f) => nutX + (f - baseFret + 0.5) * fretGap;
  const fretLineX = (i) => nutX + i * fretGap;

  const barreFret = chord.barre ? (chord.frets.find((f, s) => chord.fingers[s] === 1 && f > 0) ?? null) : null;
  const barreStr = (chord.barre && barreFret !== null)
    ? chord.frets.reduce((a, f, s) => { if (chord.fingers[s] === 1 && f === barreFret) a.push(s); return a; }, [])
    : [];
  const hasBarre = barreStr.length >= 2;
  const by1 = hasBarre ? fbStringY(barreStr[0]) : 0;
  const by2 = hasBarre ? fbStringY(barreStr[barreStr.length - 1]) : 0;
  const bcx = barreFret !== null ? dotX(barreFret) : 0;
  const W = nutX + COLS * fretGap + FB.marginRight;

  return (
    <svg viewBox={`0 0 ${W} ${fbBoardH}`} className="fr-svg" style={{ maxWidth: W * 1.7 }} role="img" aria-label={`${chord.name} chord diagram`}>
      <StringNames />
      {chord.frets.map((f, s) => {
        const x = nutX - 18, y = fbStringY(s);
        if (f === 0) return <circle key={"o" + s} cx={x} cy={y} r="7" className="fr-open" />;
        if (f === -1) return <path key={"x" + s} d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} className="fr-mute" />;
        return null;
      })}
      {baseFret === 1
        ? <rect x={nutX - 4} y={y0 - 5} width={6} height={y1 - y0 + 10} rx="2" className="fr-nut" />
        : <line x1={nutX} y1={y0 - 5} x2={nutX} y2={y1 + 5} className="fr-fret" />}
      {baseFret > 1 && <text x={dotX(baseFret)} y={17} textAnchor="middle" className="fr-label">{baseFret}fr</text>}
      {[1, 2, 3, 4, 5].map((i) => <line key={"f" + i} x1={fretLineX(i)} y1={y0 - 5} x2={fretLineX(i)} y2={y1 + 5} className="fr-fret" />)}
      {STRING_LABELS.map((_, s) => <line key={"s" + s} x1={nutX} y1={fbStringY(s)} x2={fretLineX(COLS)} y2={fbStringY(s)} className="fr-string" />)}
      <Markers frets={FB_MARKER_FRETS.filter((f) => f >= baseFret && f <= baseFret + COLS - 1)} dotX={dotX} />
      {hasBarre && <rect x={bcx - R} y={by1 - R} width={2 * R} height={by2 - by1 + 2 * R} rx={R} className="fr-dot" />}
      {hasBarre && <text x={bcx} y={(by1 + by2) / 2 + 6} textAnchor="middle" className="fr-dot-num">1</text>}
      {chord.frets.map((f, s) => {
        if (f <= 0) return null;
        if (chord.barre && chord.fingers[s] === 1 && f === barreFret) return null;
        const cx = dotX(f);
        return (
          <g key={"d" + s}>
            <circle cx={cx} cy={fbStringY(s)} r={R} className="fr-dot" />
            {chord.fingers[s] > 0 && <text x={cx} y={fbStringY(s) + 6} textAnchor="middle" className="fr-dot-num">{chord.fingers[s]}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function InteractiveFretboard({ tapped, onTap, disabled }) {
  const { stringGap, fretGap, dotR: R } = FB;
  const FRETS = 7;
  const nutX = fbNutX;
  const y0 = fbStringY(0), y1 = fbStringY(5);
  const dotX = (f) => nutX + (f - 0.5) * fretGap;
  const fretLineX = (i) => nutX + i * fretGap;
  const W = nutX + FRETS * fretGap + FB.marginRight;
  const frets = [1, 2, 3, 4, 5, 6, 7];

  return (
    <svg viewBox={`0 0 ${W} ${fbBoardH}`} className="fr-svg" style={{ maxWidth: W * 1.7 }} role="group" aria-label="Guitar fretboard. Tap where your fingers go.">
      <StringNames />
      {frets.map((f) => <text key={"fn" + f} x={dotX(f)} y={17} textAnchor="middle" className="fr-label">{f}</text>)}
      <rect x={nutX - 4} y={y0 - 5} width={6} height={y1 - y0 + 10} rx="2" className="fr-nut" />
      {frets.map((i) => <line key={"f" + i} x1={fretLineX(i)} y1={y0 - 5} x2={fretLineX(i)} y2={y1 + 5} className="fr-fret" />)}
      {STRING_LABELS.map((_, s) => <line key={"s" + s} x1={nutX} y1={fbStringY(s)} x2={fretLineX(FRETS)} y2={fbStringY(s)} className="fr-string" />)}
      <Markers frets={FB_MARKER_FRETS} dotX={dotX} />
      {frets.flatMap((f) => [0, 1, 2, 3, 4, 5].map((s) => {
        const key = `${s}-${f}`;
        const on = tapped.includes(key);
        const cx = dotX(f);
        return (
          <g key={key} className="fr-cell" data-cell={key} role="button" aria-pressed={on}
            aria-label={`String ${STRING_LABELS[s]}, fret ${f}`} onClick={() => !disabled && onTap(s, f)}>
            <rect x={cx - fretGap / 2} y={fbStringY(s) - stringGap / 2} width={fretGap} height={stringGap} fill="transparent" />
            {on && <circle cx={cx} cy={fbStringY(s)} r={R} className="fr-dot is-tap" />}
          </g>
        );
      }))}
    </svg>
  );
}

const bassStringY = (s) => BG.marginTop + s * BG.stringGap;
const bassNutX = BG.marginLeft;
const bassFretLineX = (i) => bassNutX + i * BG.fretGap;
const bassNoteX = (f) => (f === 0 ? bassNutX - 28 : bassNutX + (f - 0.5) * BG.fretGap);
const bassBoardW = bassNutX + BASS_FRETS * BG.fretGap + BG.marginRight;
const bassBoardH = BG.marginTop + 3 * BG.stringGap + BG.marginBottom;

export function BassFretboard({ glowString = null, glowCell = null, greenCell = null, redCell = null, onTap = null, showLabels = false }) {
  const boardTop = bassStringY(0) - 18;
  const boardBot = bassStringY(3) + 18;
  const boardRight = bassFretLineX(BASS_FRETS);
  const cellEq = (a, b) => !!a && !!b && a.s === b.s && a.fret === b.fret;

  return (
    <svg viewBox={`0 0 ${bassBoardW} ${bassBoardH}`} className="fr-svg fr-bass" style={{ maxWidth: bassBoardW * 1.9 }} role="img" aria-label="Bass fretboard">
      <defs>
        <linearGradient id="frBassWood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a3a22" /><stop offset="0.5" stopColor="#3a2416" /><stop offset="1" stopColor="#2a1810" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((f) => <text key={"fn" + f} x={bassNoteX(f)} y={boardTop - 7} textAnchor="middle" className="fr-label is-small">{f}</text>)}
      <rect x={bassNutX} y={boardTop} width={boardRight - bassNutX} height={boardBot - boardTop} rx="4" fill="url(#frBassWood)" stroke="#1c1009" strokeWidth="1.5" />
      {BASS_MARKER_FRETS.map((f) => <circle key={"m" + f} cx={bassNoteX(f)} cy={(bassStringY(1) + bassStringY(2)) / 2} r="7" className="fr-inlay is-bass" />)}
      {[1, 2, 3, 4, 5, 6, 7].map((i) => <line key={"fr" + i} x1={bassFretLineX(i)} y1={boardTop} x2={bassFretLineX(i)} y2={boardBot} className="fr-metal" />)}
      <rect x={bassNutX - 5} y={boardTop} width="6" height={boardBot - boardTop} rx="1.5" className="fr-bone" />
      {BASS_STRINGS.map((st, s) => {
        const y = bassStringY(s);
        const isGlow = glowString === s;
        return (
          <g key={"str" + s}>
            {isGlow && <line x1={bassNutX - 5} y1={y} x2={boardRight} y2={y} className="fr-glow-halo" strokeWidth={st.w + 12} strokeLinecap="round" />}
            <line x1={bassNutX - 5} y1={y} x2={boardRight} y2={y} className={"fr-steel" + (isGlow ? " is-glow" : "")} strokeWidth={st.w} strokeLinecap="round" />
          </g>
        );
      })}
      {BASS_STRINGS.flatMap((st, s) => st.notes.map((note, f) => {
        const x = bassNoteX(f), y = bassStringY(s);
        const isGreen = cellEq(greenCell, { s, fret: f });
        const isRed = cellEq(redCell, { s, fret: f });
        const isGlow = cellEq(glowCell, { s, fret: f });
        if (!showLabels && !(isGreen || isRed || isGlow)) return null;
        const cls = "fr-note" + (isGreen ? " is-right" : isRed ? " is-wrong" : isGlow ? " is-glow" : "");
        return (
          <g key={`n${s}-${f}`} className={cls}>
            <circle cx={x} cy={y} r={note.length > 1 ? 13 : 12} />
            {showLabels && <text x={x} y={y + 4} textAnchor="middle" fontSize={note.length > 1 ? "12" : "13"}>{note}</text>}
          </g>
        );
      }))}
      {onTap && BASS_STRINGS.flatMap((st, s) => st.notes.map((note, f) => (
        <rect key={`t${s}-${f}`} data-cell={`${s}-${f}`} x={bassNoteX(f) - BG.fretGap / 2} y={bassStringY(s) - BG.stringGap / 2}
          width={BG.fretGap} height={BG.stringGap} fill="transparent" className="fr-cell" onClick={() => onTap(s, f)} />
      )))}
    </svg>
  );
}
