// What each role can open today, in home screen order. The lists follow the
// home screens in src/App.jsx, and scripts/check-preview-menus.mjs proves it.
// "icon" names a drawing in hudIcons.jsx. "lang" marks a label that is not English.
const ITEM = {
  songbook: { id: "songbook", label: "Songbook", icon: "songbook" },
  practice: { id: "practice", label: "Start Practice", icon: "practice" },
  previewKey: { id: "previewKey", label: "Preview This Key", icon: "practice" },
  circleFill: { id: "circleFill", label: "Fill in the Circle", icon: "fill" },
  circleGames: { id: "circleGames", label: "Circle Games", icon: "games" },
  lookup: { id: "lookup", label: "Look Up a Key", icon: "lookup" },
  chords: { id: "chords", label: "Chord Diagrams", icon: "chords" },
  bass: { id: "bass", label: "Bass Fretboard", icon: "bass" },
  keyboardStudio: { id: "keyboardStudio", label: "Keyboard Studio", icon: "keys" },
  tuner: { id: "tuner", label: "Tuner", icon: "tuner" },
  ptNotes: { id: "ptNotes", label: "Notas em Português", icon: "notes", lang: "pt" },
  cutCapo: { id: "cutCapo", label: "Cut Capo Studio", icon: "capo" },
  openVoicings: { id: "openVoicings", label: "Open Voicings Studio", icon: "open" },
  richVoicings: { id: "richVoicings", label: "Rich Voicings Piano Studio", icon: "voicings" },
  students: { id: "students", label: "View Students", icon: "students" },
};

export const ROLES = [
  { id: "keys", label: "Keys student", instrument: "keys" },
  { id: "guitar", label: "Guitar student", instrument: "guitar" },
  { id: "bass", label: "Bass student", instrument: "bass" },
  { id: "teacher", label: "Teacher", instrument: "guitar", teacher: true },
];

// The same instrument rules as the student home screen in src/App.jsx.
export function studentMenu(instrument) {
  return [
    ITEM.songbook,
    ITEM.practice, ITEM.circleFill, ITEM.circleGames, ITEM.lookup,
    ...(instrument === "guitar" ? [ITEM.chords] : []),
    ...(instrument === "bass" ? [ITEM.bass] : []),
    ...(instrument === "keys" ? [ITEM.keyboardStudio] : []),
    ...(instrument !== "keys" ? [ITEM.tuner] : []),
    ITEM.ptNotes,
  ];
}

// The teacher home screen has three headed groups. The preview shows one group
// at a time, so no button ever sits over the piano.
export const TEACHER_GROUPS = [
  { title: "The circle", items: [ITEM.songbook, ITEM.previewKey, ITEM.circleFill, ITEM.circleGames, ITEM.lookup] },
  { title: "Instruments and language", items: [ITEM.chords, ITEM.bass, ITEM.keyboardStudio, ITEM.tuner, ITEM.ptNotes] },
  { title: "Teacher studios", items: [ITEM.cutCapo, ITEM.openVoicings, ITEM.richVoicings, ITEM.students] },
];

export const teacherMenu = () => TEACHER_GROUPS.flatMap((g) => g.items);
export const pianoStudentMenu = studentMenu("keys");
