import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Opening from "../immersive/Opening.jsx";
import { TEACHER_GROUPS, studentMenu } from "../immersive/menuItems.js";
import Invite from "../auth/Invite.jsx";
import { fetchRoster, signInWithPasskey, signInTeacherWithPasskey, clearTeacherPin } from "../auth/api.js";
import Entry from "./Entry.jsx";
import StyleScreen from "./StyleScreen.jsx";
import UpdateCard from "./UpdateCard.jsx";
import { WhoNote, cornerButtons } from "./MenuCorners.jsx";
import { renderActivity } from "./activities.jsx";
import { useIdleLock } from "./useIdleLock.js";
import { warmChartFonts } from "./chartFonts.js";
import { videosFor } from "./openingVideos.js";
import { TEACHER_ID, afterSignIn, afterStyle, bootPlan, canLock, gate, lockTarget } from "./flow.js";
import {
  HASH_FOR, clearSession, inviteFromHash, logActivity, readSession, readStyle, routeFromHash, servicesFor, writeSession, writeStyle,
} from "./session.js";
import "./harmony.css";

/* The real app. Sign in first, then the learning style (if none is saved),
   then the opening films, then the menu. The order is decided by the plain
   rules in flow.js; this file only carries them out.

   Sign in, sessions, the roster, the log and every storage name are today's
   (see session.js and src/auth/). */

const personOf = (session) => (!session ? null
  : session.name === TEACHER_ID ? { name: TEACHER_ID, teacher: true, instrument: "guitar" }
  : { name: session.name, teacher: false, instrument: session.instrument });

function firstState() {
  const session = readSession();
  const style = session && session.name !== TEACHER_ID ? readStyle(session.name) : null;
  const plan = bootPlan({ session, route: routeFromHash(), invite: null, style });
  return { plan, person: personOf(session), style };
}

export default function HarmonyApp() {
  const [boot] = useState(firstState);
  const [inviteToken, setInviteToken] = useState(() => inviteFromHash());
  const [stage, setStage] = useState(boot.plan.stage);            // signin, style, app
  const [lock, setLock] = useState(null);                         // null, "black", "signin"
  const [person, setPerson] = useState(boot.person);
  const [room, setRoom] = useState(() => (boot.plan.stage === "app" ? { key: 1, film: boot.plan.film, open: boot.plan.open } : null));
  const [openId, setOpenId] = useState(boot.plan.open);           // the activity that is open, or null on the menu
  const [learningStyle, setLearningStyle] = useState(boot.style);
  const [pendingRoute, setPendingRoute] = useState(boot.plan.pending);
  const [chosen, setChosen] = useState("");                       // the name picked on the sign in screen
  const [authMsg, setAuthMsg] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [roster, setRoster] = useState(null);                     // null = not loaded yet
  const [rosterErr, setRosterErr] = useState("");
  const [lockedKey, setLockedKey] = useState(null);               // the teacher's key lock
  const [group, setGroup] = useState(0);                          // which of the teacher's three groups shows
  const control = useRef(null);
  const roomCount = useRef(1);

  const loadRoster = useCallback(() => {
    fetchRoster().then((r) => { setRoster(r); setRosterErr(""); }).catch((e) => setRosterErr(e.message));
  }, []);
  useEffect(() => { loadRoster(); }, [loadRoster]);
  useEffect(() => { warmChartFonts(); }, []);

  const session = readSession();
  const shown = gate(lock ? "lock" : stage, !!session);
  const keepAlive = useIdleLock(canLock(stage) && !lock && !!session && !inviteToken, () => setLock("black"));

  /* ---------- leaving ---------- */
  const toSignIn = useCallback(() => {
    setPerson(null); setRoom(null); setOpenId(null); setLearningStyle(null); setLockedKey(null); setGroup(0);
    setChosen(""); setAuthMsg(""); setPendingRoute(null); setLock(null); setStage("signin");
  }, []);
  // Sign out: forget the remembered person and hand the device back to the name list.
  const signOut = useCallback(() => {
    clearSession(); clearTeacherPin();
    try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* the address stays as it is */ }
    toSignIn();
  }, [toSignIn]);

  // A removed student must not stay signed in on an iPad that remembers them.
  useEffect(() => {
    if (!roster) return;
    const sess = readSession();
    if (sess && sess.name !== TEACHER_ID && !roster.some((s) => s.name === sess.name)) signOut();
  }, [roster, signOut]);

  // The session was cleared somewhere else (another tab, cleared storage): back to sign in.
  useEffect(() => { if (!session && stage !== "signin") toSignIn(); }, [session, stage, toSignIn]);

  /* ---------- arriving ---------- */
  const arrive = (who, style) => {
    const resume = !!lock && !!person && person.name === who.name;
    const plan = afterSignIn({ teacher: who.teacher, style, pending: pendingRoute, resume });
    setPendingRoute(null); setChosen(""); setAuthMsg("");
    if (plan.keep) {
      // The same person came back: the room they left is still there.
      setLock(null);
      if (plan.open && control.current) control.current.open(plan.open);
      return;
    }
    setPerson(who); setLearningStyle(style); setLockedKey(null); setGroup(0); setLock(null);
    setOpenId(plan.open);
    setRoom(plan.stage === "app" ? { key: ++roomCount.current, film: plan.film, open: plan.open } : null);
    setStage(plan.stage);
  };

  const teacherSignIn = async () => {
    setAuthBusy(true); setAuthMsg("");
    try {
      await signInTeacherWithPasskey();
      writeSession(TEACHER_ID);
      arrive(personOf({ name: TEACHER_ID }), null);
    } catch (e) { setAuthMsg(e.message || "Sign-in failed"); }
    finally { setAuthBusy(false); }
  };

  const studentSignIn = async () => {
    const student = (roster || []).find((s) => s.name === chosen);
    if (!student) { setAuthMsg("Loading the student list. Try again in a moment."); return; }
    setAuthBusy(true); setAuthMsg("");
    try {
      await signInWithPasskey(student.id);
      writeSession(student.name, student.instrument);
      logActivity(student.name, { type: "login" });
      arrive({ name: student.name, teacher: false, instrument: student.instrument }, readStyle(student.name));
    } catch (e) { setAuthMsg(e.message || "Sign-in failed"); }
    finally { setAuthBusy(false); }
  };

  const pickStyle = (style, fromQuiz) => {
    setLearningStyle(style);
    writeStyle(person.name, style);
    logActivity(person.name, fromQuiz ? { type: "quiz_complete", style } : { type: "style_set", style });
    const plan = afterStyle({ changing: !!room });
    if (!plan.keep) setRoom({ key: ++roomCount.current, film: plan.film, open: null });
    setStage("app");
  };

  /* ---------- the address ---------- */
  // Keep the address pointing at where the person is: #songbook on the Songbook, nothing elsewhere.
  useEffect(() => {
    if (inviteToken || lock || shown === "signin") return;
    const want = (stage === "app" && HASH_FOR[openId]) || "";
    if (window.location.hash === want) return;
    try { window.history.replaceState(null, "", window.location.pathname + window.location.search + want); } catch (e) { /* the address stays as it is */ }
  }, [stage, openId, inviteToken, lock, shown]);

  // A changed address. It is obeyed only for someone signed in; otherwise it waits for the sign in.
  useEffect(() => {
    const onHash = () => {
      const inv = inviteFromHash();
      if (inv) { setInviteToken(inv); return; }
      const r = routeFromHash();
      if (!r) return;
      if (readSession() && stage === "app" && !lock && control.current) control.current.open(r);
      else setPendingRoute(r);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [stage, lock]);

  /* ---------- the menu ---------- */
  const teacher = !!person && person.teacher;
  const items = useMemo(() => {
    if (!person) return [];
    if (!teacher) return studentMenu(person.instrument);
    const next = (group + 1) % TEACHER_GROUPS.length;
    return [
      ...TEACHER_GROUPS[group].items,
      { id: "nextGroup", label: "Next: " + TEACHER_GROUPS[next].title, icon: "more", action: () => setGroup(next) },
    ];
  }, [person, teacher, group]);

  /* ---------- what shows ---------- */
  const update = <UpdateCard />;

  // The invite page needs no sign in, and comes before everything else, as today.
  if (inviteToken) {
    return (<>
      <Invite token={inviteToken} onExit={() => {
        try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* the address stays as it is */ }
        setInviteToken(null); loadRoster();
      }} />
      {update}
    </>);
  }

  const entry = (
    <Entry roster={roster} rosterErr={rosterErr} onRetryRoster={loadRoster}
      chosen={chosen} onChoose={(name) => { setChosen(name); setAuthMsg(""); }} onBack={() => { setChosen(""); setAuthMsg(""); }}
      busy={authBusy} message={authMsg} onStudentSignIn={studentSignIn} onTeacherSignIn={teacherSignIn} />
  );

  // THE GATE. With no session nothing but the sign in screen is drawn.
  if (shown === "signin" && !lock) return <>{entry}{update}</>;

  const who = teacher ? "teacher" : person.name;
  const ctx = {
    teacher, instrument: person.instrument, who, locked: !!lock,
    services: teacher ? [] : servicesFor(person.name),
    log: (a) => logActivity(who, a),
    ptLog: (a) => logActivity(teacher ? "" : person.name, a), // as today: this one is written under the student name only
    lockedKey, onLock: setLockedKey, keepAlive, onRosterChange: loadRoster, onSignOut: signOut,
  };
  const corners = cornerButtons({ teacher, onSignOut: signOut, onChangeStyle: () => setStage("style") });
  const covered = !!lock || stage === "style";

  return (
    <>
      <div className="hy-under" inert={covered ? "" : undefined} aria-hidden={covered || undefined}>
        {room && (
          <Opening
            key={room.key}
            control={control}
            items={items}
            films={videosFor(teacher ? "teacher" : person.instrument)}
            skipFilm={!room.film}
            initialItem={room.open ? items.find((it) => it.id === room.open) || null : null}
            menuLeft={corners.left}
            menuExtras={corners.right}
            menuNote={<WhoNote teacher={teacher} name={person.name} instrument={person.instrument} style={learningStyle} />}
            onPick={(item) => {
              setOpenId(item.id);
              if (item.id === "circleFill") ctx.log({ type: "circle_fill_start" });
              if (item.id === "circleGames") ctx.log({ type: "circle_games_open" });
            }}
            onMenu={() => setOpenId(null)}
            renderStage={(item, back, rect) => renderActivity(item, back, rect, ctx)}
          />
        )}
      </div>

      {stage === "style" && !lock && (
        <StyleScreen current={learningStyle}
          onChoose={(s) => pickStyle(s, false)} onQuizDone={(s) => pickStyle(s, true)}
          onCancel={room && learningStyle ? () => setStage("app") : undefined} />
      )}

      {lock === "black" && (
        <button type="button" className="hy-lock" aria-label="Locked. Tap to sign in." data-hy="lock" autoFocus
          onClick={() => {
            const t = lockTarget(readSession());
            if (!t) { toSignIn(); return; }
            setChosen(t.name); setAuthMsg(""); setLock("signin");
          }} />
      )}
      {lock === "signin" && entry}
      {update}
    </>
  );
}
