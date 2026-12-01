// Who is signed in, what they may see, and the activity log. Every rule and
// every storage name here is copied from src/App.jsx as it is live today, and
// scripts/check-harmony-parity.mjs proves the copy has not drifted.
import { TEACHER_ID } from "./flow.js";

// Planning Center service ids, keyed by NAME. Service access and instrument
// are separate facts. Ids: 1635885 = Link (Sunday), 1242401 = Rocket (Saturday).
export const SERVICES_BY_NAME = {
  Bernardo: ["1635885"],
  Julia:    ["1635885"],
  Lara:     ["1635885"],
  Manuela:  ["1242401"],
  Aninha:   ["1242401"],
};
export const servicesFor = (name) => SERVICES_BY_NAME[name] || [];

// Only the name, instrument and a time are stored, under mp_session. No
// secret is ever written to disk.
export const SESSION_KEY = "mp_session";

export const readSession = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (!raw || typeof raw.name !== "string" || !raw.name) return null;
    if (raw.name !== TEACHER_ID && typeof raw.instrument !== "string") return null; // pre-passkey session: sign in again
    return raw;
  } catch (e) { return null; }
};
export const writeSession = (name, instrument) => {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify({ name, instrument, at: Date.now() })); } catch (e) { /* storage blocked: the person signs in again next time */ }
};
export const clearSession = () => {
  try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* storage blocked: nothing was saved to remove */ }
};

// Learning style, saved per student under style_<name>.
export const readStyle = (name) => {
  try { return localStorage.getItem(`style_${name}`) || null; } catch (e) { return null; }
};
export const writeStyle = (name, style) => {
  try { localStorage.setItem(`style_${name}`, style); } catch (e) { /* storage blocked: the style holds for this visit only */ }
};

// The addresses worth keeping. Everything else is passing UI.
export const ROUTES = { "#songbook": "songbook", "#songbook/set": "songbook" };
export const HASH_FOR = { songbook: "#songbook" };

/** The invite token in #/invite/<token>, or null. An invite link works with no session at all. */
export const inviteFromHash = () => {
  const m = (typeof window !== "undefined" ? window.location.hash : "").match(/^#\/invite\/([0-9a-f]{32})$/);
  return m ? m[1] : null;
};

/** The screen a hash asks for, or null. Unknown hashes are ignored, not obeyed. */
export const routeFromHash = () => {
  const h = (typeof window !== "undefined" && window.location.hash) || "";
  return ROUTES[h] || null;
};

export function logActivity(name, activity) {
  try {
    const existing = JSON.parse(localStorage.getItem("c5Log") || "[]");
    existing.push({ student: name, timestamp: new Date().toISOString(), ...activity });
    localStorage.setItem("c5Log", JSON.stringify(existing));
  } catch (e) { /* storage full or blocked: practice goes on without the log line, as today */ }
}

// The 4 question learning style quiz, word for word.
export const LEARNING_STYLE_QUIZ = [
  { q: "When you try to remember a new chord, you...", options: [
    { text: "Picture where it sits on the circle", style: "visual" },
    { text: "Play it on your instrument", style: "kinesthetic" },
    { text: "Say the chord name out loud", style: "auditory" },
  ]},
  { q: "What helps you learn a new song fastest?", options: [
    { text: "Reading a chord chart", style: "visual" },
    { text: "Playing along with the recording", style: "kinesthetic" },
    { text: "Listening and picking it out by ear", style: "auditory" },
  ]},
  { q: "You'd describe music theory as...", options: [
    { text: "Patterns and diagrams to study", style: "visual" },
    { text: "Something to experiment with on your instrument", style: "kinesthetic" },
    { text: "Ideas that make sense when explained aloud", style: "auditory" },
  ]},
  { q: "When you mess up a chord, you...", options: [
    { text: "Trace back through the chart to find the mistake", style: "visual" },
    { text: "Replay it with your hands until it feels right", style: "kinesthetic" },
    { text: "Hum the right chord to hear what's off", style: "auditory" },
  ]},
];

// The same tally as today: the style with the most answers wins, and a tie
// goes to the first of visual, kinesthetic, auditory.
export function quizWinner(answers) {
  const tally = { visual: 0, kinesthetic: 0, auditory: 0 };
  answers.forEach((x) => tally[x]++);
  return Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0];
}

// Today's four style choices. The words are today's; the picture marks in
// front of them are gone (the approved design has none).
export const STYLE_CHOICES = [
  { id: "visual", label: "Visual", sub: "Charts, patterns, seeing things laid out" },
  { id: "kinesthetic", label: "Hands-On", sub: "Tapping, building, doing things yourself" },
  { id: "auditory", label: "Listening", sub: "Hearing it explained, reading clues out loud" },
  { id: "quiz", label: "Not sure? Take the quiz", sub: "4 quick questions to figure it out" },
];
export const STYLE_LABEL = { visual: "Visual", kinesthetic: "Hands-On", auditory: "Listening" };
export const INSTRUMENT_LABEL = { keys: "Keys", guitar: "Guitar", bass: "Bass" };
