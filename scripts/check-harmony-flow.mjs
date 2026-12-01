// Checks the real app's flow rules (src/harmony/flow.js) and the opening
// video table (src/harmony/openingVideos.js).
// Run: node scripts/check-harmony-flow.mjs
import {
  TEACHER_ID, LOCK_MS, FILM_WAIT_MS, bootPlan, gate, afterSignIn, afterStyle, canLock, lockTarget, filmFallback, menuCorners,
} from "../src/harmony/flow.js";
import { OPENING_VIDEOS, videosFor } from "../src/harmony/openingVideos.js";

let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log("FAIL:", msg); } };
const same = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}\n      got  ${JSON.stringify(a)}\n      want ${JSON.stringify(b)}`);

const student = { name: "Lara", instrument: "keys" };
const teacher = { name: TEACHER_ID };

/* 1. First screen */
same(bootPlan({ session: null, route: null, invite: null, style: null }),
  { stage: "signin", film: false, open: null, pending: null }, "not signed in: sign in is first, no film");
same(bootPlan({ session: null, route: "songbook", invite: null, style: null }),
  { stage: "signin", film: false, open: null, pending: "songbook" }, "#songbook without a session: sign in first, the address is kept for later");
same(bootPlan({ session: null, route: null, invite: "a".repeat(32), style: null }),
  { stage: "invite", film: false, open: null, pending: null }, "an invite link needs no sign in");
same(bootPlan({ session: student, route: "songbook", invite: "a".repeat(32), style: "visual" }),
  { stage: "invite", film: false, open: null, pending: "songbook" }, "an invite link wins even with a session");
same(bootPlan({ session: student, route: null, invite: null, style: "visual" }),
  { stage: "app", film: true, open: null, pending: null }, "remembered student: straight to the films, then the menu");
same(bootPlan({ session: student, route: null, invite: null, style: null }),
  { stage: "style", film: false, open: null, pending: null }, "remembered student with no saved style: the style screen first");
same(bootPlan({ session: teacher, route: null, invite: null, style: null }),
  { stage: "app", film: true, open: null, pending: null }, "remembered teacher: films, then the menu (no style needed)");
same(bootPlan({ session: student, route: "songbook", invite: null, style: "visual" }),
  { stage: "app", film: false, open: "songbook", pending: null }, "remembered session on #songbook: straight to the Songbook, no films");
same(bootPlan({ session: student, route: "songbook", invite: null, style: null }),
  { stage: "app", film: false, open: "songbook", pending: null }, "#songbook goes straight in even with no saved style, as today");

/* 2. The gate: no screen without a session */
for (const stage of ["app", "style", "lock"]) {
  ok(gate(stage, false) === "signin", `gate: "${stage}" with no session must be the sign in screen`);
  ok(gate(stage, true) === stage, `gate: "${stage}" with a session stays`);
}
ok(gate("signin", false) === "signin" && gate("signin", true) === "signin", "gate: sign in is always allowed");
ok(gate("invite", false) === "invite", "gate: the invite page needs no session");

/* 3. After sign in */
same(afterSignIn({ teacher: false, style: null, pending: null, resume: false }),
  { stage: "style", film: false, open: null, keep: false }, "new student, no style: learning style screen");
same(afterSignIn({ teacher: false, style: null, pending: "songbook", resume: false }),
  { stage: "style", film: false, open: null, keep: false }, "new student, no style, with a parked address: style first, the address is dropped, as today");
same(afterSignIn({ teacher: false, style: "auditory", pending: null, resume: false }),
  { stage: "app", film: true, open: null, keep: false }, "student with a style: films then menu");
same(afterSignIn({ teacher: true, style: null, pending: null, resume: false }),
  { stage: "app", film: true, open: null, keep: false }, "teacher: films then menu");
same(afterSignIn({ teacher: false, style: "visual", pending: "songbook", resume: false }),
  { stage: "app", film: false, open: "songbook", keep: false }, "#songbook after sign in: straight to the Songbook, no films");
same(afterSignIn({ teacher: true, style: null, pending: "songbook", resume: false }),
  { stage: "app", film: false, open: "songbook", keep: false }, "#songbook after teacher sign in: straight to the Songbook, no films");
same(afterSignIn({ teacher: false, style: "visual", pending: null, resume: true }),
  { stage: "app", film: false, open: null, keep: true }, "unlock by the remembered person: back where they were, no films");
same(afterSignIn({ teacher: false, style: "visual", pending: "songbook", resume: true }),
  { stage: "app", film: false, open: "songbook", keep: true }, "unlock with a parked address: keep the room, open the Songbook, no films");
same(afterSignIn({ teacher: false, style: null, pending: null, resume: true }),
  { stage: "style", film: false, open: null, keep: true }, "unlock while still choosing a style: back to the style screen");

/* 4. After the learning style screen */
same(afterStyle({ changing: false }), { stage: "app", film: true, keep: false }, "first style choice: then the films, then the menu");
same(afterStyle({ changing: true }), { stage: "app", film: false, keep: true }, "Change Learning Style from the menu: back to the menu, no films");

/* 5. The 15 minute lock */
ok(LOCK_MS === 15 * 60 * 1000, "the lock is 15 minutes");
ok(canLock("app") && canLock("style"), "the app and the style screen lock");
ok(!canLock("signin") && !canLock("lock") && !canLock("invite"), "sign in, the lock itself and the invite page never lock");
same(lockTarget(student), { name: "Lara", teacher: false }, "a tap on the lock: the Face ID step for the remembered student");
same(lockTarget(teacher), { name: TEACHER_ID, teacher: true }, "a tap on the lock: the Face ID step for the remembered teacher");
ok(lockTarget(null) === null, "a tap on the lock with no session: the name list");

/* 6. The films never block the app */
ok(FILM_WAIT_MS === 6000, "the wait is 6 seconds");
ok(filmFallback({ error: true, online: true, stalledMs: 0 }) === true, "a film that fails to load: menu over the still");
ok(filmFallback({ error: false, online: false, stalledMs: 0 }) === true, "offline: menu over the still");
ok(filmFallback({ error: false, online: true, stalledMs: 6000 }) === true, "not moving for 6 seconds: menu over the still");
ok(filmFallback({ error: false, online: true, stalledMs: 5999 }) === false, "under 6 seconds: keep waiting");
ok(filmFallback({ error: false, online: true, stalledMs: 0 }) === false, "all well: the films play");

/* 7. The video table */
for (const who of ["keys", "guitar", "bass", "teacher"]) {
  same(videosFor(who), { arrival: "arrival.mp4", walk: "to-piano.mp4", still: "menu-still.jpg" }, `${who} uses the house films today`);
  ok(Object.prototype.hasOwnProperty.call(OPENING_VIDEOS, who), `the table has a line for ${who}`);
}
same(videosFor("ukulele"), videosFor("keys"), "an instrument with no line of its own falls back to the house films");
same(videosFor(undefined), videosFor("keys"), "no instrument falls back to the house films");

/* 8. The menu's bottom corners */
same(menuCorners({ teacher: false }), ["signOut", "changeStyle"], "student corners: Sign out and Change Learning Style");
same(menuCorners({ teacher: true }), ["signOut"], "teacher corner: Sign out only");

console.log(`\n${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
