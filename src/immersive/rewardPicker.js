/* Which window film plays next. The same rules as the iPad app
   (Harmony/Core/Scenes.swift):
   - Christmas films play December 1 to December 26, and in 2026 to December 28.
   - In season, each player sees every Christmas film before any other film.
   - After that the two groups are picked about half and half.
   - Inside a group the film unseen longest goes first. */

const ALL_YEAR = [
  "dolphins", "pandas", "lion", "monkeys", "elephants", "giraffe", "penguins", "whales", "polarbears",
  "foxes", "puppies", "koala", "bunny", "turtles", "octopus",
];
const CHRISTMAS = [
  "reindeer", "snowman", "elves-ribbon", "gingerbread", "penguins", "puppy", "chimney", "camel", "snowballs",
  "shepherds", "gift", "nativity", "gift-toss", "santa-nativity", "drummer",
].map((n) => "xmas-" + n);

export const SCENES = [...ALL_YEAR, ...CHRISTMAS];

export const inChristmasSeason = (day) =>
  day.getMonth() === 11 && day.getDate() <= (day.getFullYear() === 2026 ? 28 : 26);

const one = (list, random) => list[Math.floor(random() * list.length)];

// progress: { rounds, seen: [], lastRound: {}, lastPlayed } is changed in place.
export function pickScene(progress, { today = new Date(), heard = new Set(), random = Math.random } = {}) {
  progress.rounds = (progress.rounds || 0) + 1;
  progress.seen = progress.seen || [];
  progress.lastRound = progress.lastRound || {};
  let pool = inChristmasSeason(today) ? SCENES : ALL_YEAR;
  if (pool === SCENES) {
    const unseen = CHRISTMAS.filter((id) => !progress.seen.includes(id));
    pool = unseen.length ? unseen : random() < 0.5 ? CHRISTMAS : ALL_YEAR;
  }
  const fresh = pool.filter((id) => !heard.has(id));
  if (fresh.length) pool = fresh;
  const rest = pool.filter((id) => id !== progress.lastPlayed);
  if (rest.length) pool = rest;
  const oldest = Math.min(...pool.map((id) => progress.lastRound[id] || 0));
  const id = one(pool.filter((i) => (progress.lastRound[i] || 0) === oldest), random);
  if (!progress.seen.includes(id)) progress.seen.push(id);
  progress.lastRound[id] = progress.rounds;
  progress.lastPlayed = id;
  return id;
}

const shown = new Set(); // films shown since the page opened, whoever was playing

export function nextScene(owner) {
  const key = "harmony.scenes." + owner;
  let progress = {};
  try { progress = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (e) { progress = {}; }
  if (shown.size >= SCENES.length) shown.clear();
  const id = pickScene(progress, { heard: shown });
  shown.add(id);
  try { localStorage.setItem(key, JSON.stringify(progress)); } catch (e) { /* storage blocked: films still play */ }
  return id;
}
