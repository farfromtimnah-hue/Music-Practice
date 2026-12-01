// The app's flow rules, as plain functions. No React and no browser, so
// scripts/check-harmony-flow.mjs can prove every rule in node.
//
// Stages: "invite" (parent setup link), "signin", "style" (learning style),
// "app" (films, menu and every activity), "lock" (the black screen).
export const TEACHER_ID = "__teacher__";
export const LOCK_MS = 15 * 60 * 1000;
export const FILM_WAIT_MS = 6000;

/* The first screen of an app load.
   session: the remembered person or null. route: the screen the address asks
   for ("songbook") or null. invite: the invite token or null. style: the
   remembered student's saved learning style or null. */
export function bootPlan({ session, route, invite, style }) {
  const plan = (stage, film, open, pending) => ({ stage, film, open, pending });
  if (invite) return plan("invite", false, null, route || null);
  if (!session) return plan("signin", false, null, route || null);
  if (route) return plan("app", false, route, null);          // a deep link goes straight in, no films
  if (session.name === TEACHER_ID || style) return plan("app", true, null, null);
  return plan("style", false, null, null);                     // a student still has to pick a style
}

/* One place that decides whether a stage may show. Nothing but the sign in
   screen and the invite page is reachable without a session. */
export function gate(stage, hasSession) {
  if (stage === "signin" || stage === "invite") return stage;
  return hasSession ? stage : "signin";
}

/* Where a successful sign in lands.
   pending: an address parked while signed out or locked. resume: true when the
   remembered person is unlocking, so the room they left is still there. */
export function afterSignIn({ teacher, style, pending, resume }) {
  const keep = !!resume;
  if (!teacher && !style) return { stage: "style", film: false, open: null, keep };
  if (pending) return { stage: "app", film: false, open: pending, keep };
  return { stage: "app", film: !keep, open: null, keep };
}

/* Where the learning style screen leads. changing: it was opened from the
   menu's Change Learning Style button, so the room is already there. */
export function afterStyle({ changing }) {
  return changing ? { stage: "app", film: false, keep: true } : { stage: "app", film: true, keep: false };
}

export const canLock = (stage) => stage === "app" || stage === "style";

/* Who the lock screen asks to sign in again: the remembered person, or
   nobody (the name list) when no session is left. */
export function lockTarget(session) {
  if (!session) return null;
  return { name: session.name, teacher: session.name === TEACHER_ID };
}

/* The films must never block the app. True means: stop waiting and show the
   menu over the still picture of the final frame. */
export function filmFallback({ error, online, stalledMs }) {
  return !!error || online === false || stalledMs >= FILM_WAIT_MS;
}

/* The quiet buttons in the bottom corners of the menu. */
export const menuCorners = ({ teacher }) => (teacher ? ["signOut"] : ["signOut", "changeStyle"]);
