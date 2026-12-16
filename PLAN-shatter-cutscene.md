# PLAN: Shatter cutscene

Goal: the moment Becky's date message shatters becomes a short scripted
cutscene that draws all attention to it, inspired by the Undertale death
screen and anime impact frames: everything goes black except the message, a
beat of silence, the message shatters and the 3 pieces fly away, white text
explains what happened, and "Continue" brings the player back to the chat.

Read NOTES.md first. Work one stage at a time. After each stage: test on a real
phone, commit in Git, then start a new chat for the next stage.
Use the game's own font and visual style (see the Graphics and Visual
consistency notes). Placeholders are fine, but everything must match the rest
of the app.

## How this fits the other plans
- It is the trigger target of the collision logic ("the shatter happens when
  a falling message hits the Becky message", see the earlier prompt).
- It **replaces** these parts of PLAN-flood-integration.md:
  - Stage 5/6: the 3 pieces do NOT become physics objects buried in the flood.
    They fly away on a black screen with scripted motion (simple, no physics).
    The 3 cut shapes are still needed, so reuse the clip-path piece idea from
    Stage 5.
  - Stage 7 (Aftermath): the end state is defined by this plan's last stage.
- The 3 pieces are the 3 fragments the player must find later (fragment
  system comes in a separate plan). Each piece has a fixed id (`fragment-1`,
  `-2`, `-3`) and its own cut shape, so later they can be shown again.

## The sequence (timeline)
All durations are numbers in `data/shatter-cutscene.js`, so they can be tuned
without touching code.

1. **Impact:** a falling message hits the Becky message. The flood physics
   freezes instantly (hit-stop, ~100 ms). Chat input is disabled.
2. **Impact flash (optional, anime impact frame):** a single very short white
   flash (1-2 frames), then straight to black. One flash only, never repeated
   (photosensitivity).
3. **Blackout:** everything goes black within ~150 ms, except the Becky
   message, which stays visible on top (it is cloned into the overlay at the
   exact same position and size, so nothing visibly jumps).
4. **The pause (~1 second):** silence. Only the message on black. Thin crack
   lines appear on it, marking where it will break (3 pieces). Optionally a
   tiny tremble.
5. **Shatter:** the message breaks along the cracks into 3 pieces. They fly out
   of the frame in 3 directions (default: up-left, up-right, down) with
   rotation, leaving the screen completely. Small screen shake, sound hook
   (sound comes later).
6. **Empty black (~0.5-1 s).**
7. **The text appears** in white on black (fade in, or typewriter effect):

   > Oh no! Finally a decent person, and their message with date details
   > shattered under the sheer weight of unsolicited messages. Find the three
   > fragments to secure the date!!

8. **Continue button** appears after the text has finished. Tapping the screen
   while the text is still appearing completes the text instantly.
9. **Return:** the black fades away (~500 ms) and the player is back in the
   Becky chat, as before the flood (see "State after the cutscene").

## State after the cutscene
- The flood is gone (all bubbles removed, physics stopped, no leftovers).
- The chat is back and usable. In the place of the shattered message, the chat
  shows an empty "broken message" spot (3 empty gaps, no readable
  date/time/place). Later, every fragment the player finds appears in its gap
  in that spot, each time the player returns to the Becky chat (see Stage 7).
- State saves: `shattered: true`, and 3 fragments `fragment-1..3` marked not
  yet found.
- A reload during the cutscene resumes at the black text screen (stage 7-8),
  without replaying the animation. A reload after the cutscene never replays it.

## Technical approach (so the agent doesn't have to guess)
- One overlay layer above everything (flood, chat, tabs). Its black background
  is a simple full-screen element with a fade, not a filter on the page.
- The message clone and the 3 pieces live in this overlay. The 3 pieces are
  the same element cut with 3 different `clip-path: polygon(...)` shapes.
  Cut shapes (as percentages) and each piece's flight direction, distance,
  rotation and duration are in the data file.
- The pieces move with simple scripted animation (CSS transitions or
  `requestAnimationFrame`), not Matter.js.
- The cutscene is one function, e.g. `playShatterCutscene(messageElement)`,
  that runs the timeline above and calls an `onFinished` callback at the end.
  It can be started from the browser console for testing.
- Respect `prefers-reduced-motion`: skip the flash, the shake and the tremble,
  keep the black, the shatter and the text.
- Block all touch input except the text/Continue tap while it plays.

## Stages

### Stage 1: Data and state
Create `data/shatter-cutscene.js`: the text, all timing values, the 3 cut
shapes, the 3 flight directions/rotations. Add `shattered` and the 3 fragment
slots to the central state with save/load.
Test: values load, state survives a reload.

### Stage 2: Blackout with the spotlighted message
`playShatterCutscene(el)` creates the overlay, clones the message at the exact
position, and fades everything else to black. For this stage it stops there,
and a temporary button/console command restores it.
Test: start it from the console with the Becky message in the chat. The message
must not move or change size when the black appears, on different phone sizes.

### Stage 3: Hit-stop, flash and the pause
Add the freeze of the flood physics, the optional single white flash, and the
~1 second pause with crack lines (and the tiny tremble).
Test: it reads as a held breath. Flash is a single short flash. Timing values
can be changed in the data file and take effect.

### Stage 4: The shatter
The message splits into the 3 pieces along the cracks, and they fly out of the
frame in 3 directions with rotation. Add the small screen shake and a sound
hook (empty function for now).
Test: all 3 pieces are visible and distinct while flying, they leave the
screen completely, and nothing is left behind in the page afterwards (check the
elements in dev tools). Try messages of different widths.

### Stage 5: Text screen and return to the chat
White text on black after the empty beat, typewriter or fade in, tap to
complete, Continue button, black fades out and the chat is revealed. Save
`shattered` at the moment the text appears, so a reload resumes correctly.
Test: tapping early completes the text; Continue works once even if tapped
twice quickly; a reload at the text screen returns to the text screen.

### Stage 6: Connect to the flood
Replace the temporary trigger with the collision trigger from the flood plan:
the cutscene starts when a falling message hits the Becky message. After the
cutscene, the flood is cleaned up completely and the chat becomes usable again,
with a simple empty placeholder in place of the message (Stage 7 builds the
real broken message).
Test: play from the intro through the Becky chat to the cutscene and back.
Repeat the cutscene start 10 times in testing (reset state): nothing leaks,
nothing slows down.

### Stage 7: The broken message in the chat (fragments appear here)
The spot where the shattered message used to be now shows the fragments the
player has collected, so the chat doubles as the progress display.
- The spot keeps the exact size of the original message bubble, so the chat
  layout never jumps when a fragment is added.
- It contains 3 slots. A slot shows either:
  - an empty gap (dark/cracked void in the shape of the missing piece), if the
    fragment is not found yet, or
  - the piece itself, in its original position and cut shape (the same
    `clip-path` shape as in the cutscene), if the fragment is found. A piece
    only shows its own part of the original bubble and text, so with 1 or 2
    pieces the message is only partly readable, like a torn puzzle.
- With 0 fragments found, the spot looks like a message that is missing. With
  all 3 found, the pieces fit together and the message is fully readable (with
  thin crack lines still visible). What happens next belongs to the ending plan.
- The full original text stays in the chat data (`becky-date`) as the source for
  the pieces, but is never shown whole before all 3 are found.
- The spot reads which fragments are found from the central state
  (`fragments`), when the chat is opened. If a fragment is found while the chat
  is open, it updates live.
- This plan does NOT build how fragments are found (minigames, fragment
  system). For testing, expose `setFragmentFound(id, true/false)` on the browser
  console (ids 1-3). A fragment appearing can use a small, quick animation
  (for example the piece sliding in), optional.
Test: with 0, 1, 2 and 3 fragments set through the console, the spot looks
right in each case; reload keeps it; the layout doesn't jump; the pieces fit
together exactly with no visible gaps or overlaps when all 3 are found, on
different phone sizes.

### Stage 8: Polish
- Reduced-motion behavior
- Very small and very large screens, desktop
- Rotating the phone mid-cutscene doesn't break the layout
- Hook up sound later when assets exist

## Out of scope
- Final sound effects and music
- Final graphics for cracks and the message bubble (placeholders are fine)
- The fragment collection screen and the minigames (separate plans)

## Open questions for the user (with defaults)
1. How should the empty gaps look in the broken message before pieces are
   found? (default: dark gaps in the shape of the missing pieces, with a thin
   crack outline, matching the bubble style)
2. Text appearance: fade in or typewriter? (default: typewriter, tap to
   complete)
3. Directions of the 3 pieces. (default: up-left, up-right, down)
4. Do you want the white impact flash at all? (default: yes, a single short
   flash, turned off with reduced motion)
5. Should there be a short "skip" for people who replay it? (default: no, it's
   about 6-8 seconds)
