// Content and tuning for the scripted shatter cutscene.
// All timings are in milliseconds; change the numbers here to tune the
// cutscene without touching code.

export const shatterCutscene = {
  // Shown in white on black after the pieces have flown away.
  text:
    "Oh no! Finally a decent person, and their message with date details " +
    "shattered under the sheer weight of unsolicited messages. Find the three " +
    "fragments to secure the date!!",
  continueLabel: "Continue",

  // One short white impact flash. Never repeats (photosensitivity); reduced
  // motion turns it off too.
  flashEnabled: true,

  timing: {
    hitStopMs: 100, // flood physics freezes when the hit lands
    flashMs: 40, // single white flash
    blackoutMs: 150, // everything except the message fades to black
    pauseMs: 1000, // held-breath pause with crack lines
    crackRevealMs: 150, // crack lines fade in at the start of the pause
    trembleMs: 180, // tiny message tremble during the pause
    shakeMs: 220, // screen shake when the message breaks
    emptyBeatMs: 700, // empty black after the pieces leave the frame
    typewriterCharMs: 18, // reveal speed of the text, per character
    continueDelayMs: 200, // wait after the text finishes before Continue
    returnMs: 500, // black fades out and the chat is revealed again
  },

  // Small movements (skipped with reduced motion).
  trembleAmplitudePx: 1.5,
  shakeAmplitudePx: 6,

  // The 3 pieces of the message = the 3 fragments the player has to find.
  // clipPath polygons are percentages of the message box. Together they tile
  // the whole rectangle exactly (no gaps, no overlaps).
  // Flight: direction is a vector (its length does not matter), rotation is in
  // degrees, durationMs is the flight time. `distance` is how far past the
  // exact edge of the screen the piece travels: 1 = just barely off-screen,
  // 1.15 = a little extra so it always leaves completely on every phone size.
  pieces: [
    {
      id: "fragment-1",
      clipPath: "polygon(0% 0%, 54% 0%, 48% 50%, 0% 56%)",
      direction: { x: -0.75, y: -0.66 },
      distance: 1.15,
      rotation: -75,
      durationMs: 700,
    },
    {
      id: "fragment-2",
      clipPath: "polygon(54% 0%, 100% 0%, 100% 62%, 48% 50%)",
      direction: { x: 0.75, y: -0.66 },
      distance: 1.15,
      rotation: 70,
      durationMs: 720,
    },
    {
      id: "fragment-3",
      clipPath: "polygon(0% 56%, 48% 50%, 100% 62%, 100% 100%, 0% 100%)",
      direction: { x: 0, y: 1 },
      distance: 1.15,
      rotation: 38,
      durationMs: 680,
    },
  ],
};
