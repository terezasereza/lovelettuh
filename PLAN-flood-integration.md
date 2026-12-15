# PLAN: Flood integration, scripted events and shatter

Goal: bring the isolated physics prototype into the main game and use it in two
scripted moments:
- **Flood 1:** the screen fills with men's messages. Hidden among them is one
  pink message from Becky. Tapping it opens the chat with Becky.
- **Flood 2:** near the end of the Becky chat, a flood hits and one specified
  Becky message shatters into 3 pieces.

Before this, a placeholder intro scene is needed as the entry point.

Read NOTES.md first. Work one stage at a time. After each stage: test on a real
phone, commit in Git, then start a new chat for the next stage.

## Order of stages (and why)
1. Make the flood reusable (everything else depends on this)
2. Scene flow + placeholder intro scene (the entry point)
3. Flood 1 in the game + pink Becky message
4. Becky chat with scripted events (needed to trigger Flood 2)
5. Shatter effect as an isolated prototype (risky, so test it alone first)
6. Flood 2 + shatter integrated into the Becky chat
7. Aftermath and state

Stage 5 does not depend on stages 2-4, so it can be done earlier if you want to
find out sooner whether the shatter looks good.

---

## Stage 1: Make the flood reusable

**Goal:** the prototype becomes a module the main game can start and stop. The
prototype page keeps working.

**Tasks**
- Move the physics code into `core/flood.js` with a small interface, for example:
  `startFlood(container, options)`, `stopFlood()`, `clearAll()`.
- `options` controls: which messages to spawn (list from `data/`), how many, how
  fast, the colors per sender, and a list of **special bubbles** (see Stage 3).
- The flood draws into a container element passed in (an overlay layer on top
  of the screen), not into a hardcoded page element.
- `stopFlood()` removes every bubble, stops the physics loop and leaves no
  elements or listeners behind.
- Optional callbacks: `onBubbleCleared`, `onSpecialTapped`, `onFull` (screen
  is full).

**Done when:** the old prototype page runs on the new module, and starting and
stopping the flood 10 times in a row leaves no leftover elements and no slowdown.

---

## Stage 2: Scene flow and placeholder intro scene

**Goal:** the game starts in a text-only placeholder for the future profile
creation / intro cutscene, then moves on to the next scene.

**Tasks**
- Add a simple scene manager in `core/`: `goToScene(name)`, the current scene
  stored in the central state, each scene is a file in `scenes/`.
- Create `scenes/intro.js`: a screen with a few lines of text introducing
  Alice (who she is, that she is looking for love, that she just joined a
  dating app) and a "Continue" button. Placeholder text is fine, graphics come
  later.
- Add a tiny scripted-event mechanism: a scene or chat can call
  `runEvent("flood1")`, and events are defined in one place (`data/events.js`).
- For now, "Continue" calls `runEvent("flood1")`, which does nothing yet.
- State remembers `introDone`. Opening the intro QR again after it is done
  must not break anything (it may replay or skip, decide in the open questions).

**Done when:** opening `#/intro` shows the text scene, "Continue" works, and a
reload doesn't break the state.

---

## Stage 3: Flood 1 in the game + pink Becky message

**Goal:** after the intro, the main game shows the flood. One pink message from
Becky is hidden among the men's messages. Tapping it opens the Becky chat.

**Tasks**
- `runEvent("flood1")` starts the flood on an overlay above the app. The flood
  fills the screen over a few seconds with men's messages (data-driven texts).
- The pink bubble is a **special bubble** in `options`: different color, sender
  "Becky", spawned at a set moment (for example the 15th message) so it ends up
  buried in the pile.
- The player can flick the men's messages away to find the pink one.
- A **tap** on the pink bubble must be told apart from a drag or flick: if the
  finger moves less than a small distance and lets go quickly, it counts as a
  tap. A drag still moves it.
- On tap: stop the flood (with a short transition), and go to the chat with
  Becky.
- The pink bubble cannot be flicked out of the frame, so it can't be lost.
  (Decision: see open questions.)
- State saves that flood 1 has happened, so a reload does not start it again.

**Done when:** intro -> flood -> find pink bubble -> Becky chat works on a phone,
and a reload in the middle of the flood doesn't leave the game stuck.

---

## Stage 4: Becky chat with scripted events

**Goal:** the Becky chat works with multiple-choice replies and can fire events
at specific messages. If the chat engine already exists, only add the events.

**Tasks**
- Chat script in `data/` for Becky: nodes with a message from Becky and 1-3
  choices for Alice, each pointing to the next node (see NOTES.md).
- Write a short placeholder conversation that ends with Becky planning the date
  and the specific message to be shattered (date, time, place). Mark that
  message in the data, for example `id: "becky-date"`.
- A node can have an `event`, for example `event: "flood2"`, that is run when
  the node is shown or when the player makes the choice before it.
- The chat shows messages one after another (with a short "typing" delay) so
  the pacing feels natural, and saves progress so a reload resumes the chat.

**Done when:** the chat can be played from the first message to the
`becky-date` message, and a test event on a node runs correctly (a simple
console message is enough).

---

## Stage 5: Shatter effect (isolated prototype)

**Goal:** prove that a chat bubble can shatter into 3 pieces and the pieces
look good falling under the weight of the flood. Built on a separate test page,
like the first physics prototype.

**Tasks**
- Test page with a chat bubble (text like "Saturday, 7pm, Cafe Kalff").
- Scripted effect, not real fracture simulation: the bubble is displayed as 3
  copies of the same element, each cut with a different `clip-path` polygon so
  together they form the whole bubble. The jagged cut lines are pre-defined.
- A `shatterBubble(element)` function: replaces the bubble with the 3 pieces,
  gives each piece a physics body (a simple rectangle approximating its shape)
  and a push in a different direction with some spin.
- Short screen shake and (optional, later) sound.
- The pieces keep their text readable as long as they are visible.
- Add a temporary button on the test page that fills the screen with flood
  messages and then shatters the bubble under them, to test the combination.

**Done when:** the shatter looks believable on a real phone, runs smoothly with
60+ bubbles, and the pieces are clearly 3 separate fragments.

---

## Stage 6: Flood 2 and shatter inside the Becky chat

**Goal:** at the `flood2` event, the flood hits the open Becky chat and the
`becky-date` message shatters.

**Tasks**
- `runEvent("flood2")` starts the flood over the chat screen. The chat stays
  visible underneath.
- The `becky-date` message is the one in the chat that gets shattered. When the
  flood is heavy enough (after N messages or a set time), call
  `shatterBubble` on that message's element.
- The 3 pieces become physics objects in the same world as the flood, so they
  get buried and pushed around by the men's messages.
- During this moment the chat input (choices) is disabled.
- State saves that flood 2 and the shatter have happened.

**Done when:** playing from the start through the Becky chat ends in the flood
and the shatter, and a reload afterwards does not repeat it.

---

## Stage 7: Aftermath and state

**Goal:** a defined state after the shatter, so the later stages (fragment
system, minigames) have something to build on.

**Tasks**
- Decide and implement what the player sees after the shatter (default: the
  flood stays and the player can clear it; the 3 pieces are removed from the
  physics world and replaced by a message such as "Becky's message is gone.
  Find the pieces.").
- Save in state: `shattered: true` and 3 fragments with ids (`fragment-1`,
  `-2`, `-3`) marked as not yet found.
- No fragment display or minigames yet. That's a separate plan.

**Done when:** after the shatter, the app returns to a normal usable state and
the state contains the 3 fragment slots.

---

## Out of scope for this plan
- Final graphics, sound and haptics (placeholders only)
- The 3 minigames, the fragment collection screen and the ending
- QR routing for minigames
- The "falling message after each reply" mechanic from the first concept
  (unless you want it added as an extra event later)

## Open questions for the user (with defaults)
1. When the intro QR is scanned again after the intro is finished: replay it or
   skip to the chat? (default: replay, so the QR always works)
2. Can the pink bubble be flicked away? (default: no, it stays in the frame)
3. Does flood 1 fill the screen automatically, or only while the player keeps
   interacting? (default: fills automatically over about 8 seconds)
4. Which exact Becky message shatters, and what should it say? (default: the
   message with the date, time and place)
5. After flood 2, can the player clear the flood or does it disappear by
   itself? (default: the player clears it by flicking, like in the intro)
