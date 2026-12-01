// The opening films, chosen by the signed in person's instrument. The files
// live in public/immersive/. Nothing here is loaded before the person is known.
//
// To give an instrument its own films: add the three files, then change that
// instrument's line to, for example,
//   bass: { arrival: "bass-arrival.mp4", walk: "bass-to-piano.mp4", still: "bass-still.jpg" },
// "still" is a picture of the last frame of "walk". It is what the menu sits
// over when the films cannot play.
const HOUSE = { arrival: "arrival.mp4", walk: "to-piano.mp4", still: "menu-still.jpg" };

export const OPENING_VIDEOS = {
  keys: HOUSE,
  guitar: HOUSE,
  bass: HOUSE,
  teacher: HOUSE,
};

export const videosFor = (who) =>
  (Object.prototype.hasOwnProperty.call(OPENING_VIDEOS, who) ? OPENING_VIDEOS[who] : HOUSE);
