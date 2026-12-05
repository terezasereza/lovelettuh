# PLAN: Physics prototype (falling messages)

Goal: prove the riskiest part first. Message bubbles fall from the top of the
screen, tumble, pile up, and the player can drag and flick them out of the frame.
It must feel good and run smoothly on a real phone. Nothing else (no chat,
no story) is part of this step.
Build in small steps. After each step: test on phone, commit in Git, then continue.

## Design decisions (so the agent doesn't have to guess)

### 1. Approach
- Matter.js runs the physics. Each message bubble is a normal HTML element
  whose position and rotation are updated every frame from its physics body
  (`transform: translate(...) rotate(...)`, not `left/top`).
- "Ragdoll" here means rigid bodies that tumble and collide with a slight
  random tilt and spin. No jointed ragdolls, not needed.

### 2. Bounds
- Floor at the bottom of the play area, so messages can pile up (needed later
  for the flood).
- No side walls: a bubble pushed past the left or right edge (or thrown above
  the top) leaves the frame and is removed from the world and the page.
- A removed bubble counts as "cleared" (a counter in state, useful later).

### 3. Dragging
- Pointer Events (works for touch and mouse). The player grabs a bubble,
  drags it, and releasing it carries over the finger's velocity so it can be
  flicked away.
- Dragging must not scroll the page or trigger browser gestures
  (`touch-action: none`).
- Only the grabbed bubble moves; others react through collisions.

### 4. Content
- Bubbles show short placeholder texts ("hey beautiful", "u up?", ...) from a
  list in the data folder. Varied sizes (short/long messages) so the pile
  looks organic.

### 5. Performance
- Cap on bubbles alive at once (start with 40, test higher).
- Sleeping bodies enabled so the pile settles and costs little CPU.
- Test on the oldest phone available, not only on the newest.

## Steps

### Step 1: Matter.js setup
Add Matter.js locally (`lib/`). Create a test page/screen with a physics world
(gravity, floor) and one hard-coded falling box drawn as a div.
Test: box falls and rests on the floor; runs on phone and desktop.

### Step 2: Message bubbles
Replace the box with styled message bubbles of varying size and text. A
function `spawnMessage()` drops a new bubble from a random x position above
the screen with a slight random tilt and spin. Add a temporary "spawn" button.
Test: tap the button repeatedly, bubbles pile up realistically.

### Step 3: Drag and flick
Pointer-based dragging as described above. Releasing carries velocity.
Test: grab, drag, drop gently (it should land on the pile); flick fast to the
side (it should fly out); try with two fingers on two bubbles; try at the
edge of the screen.

### Step 4: Removal and cleanup
Bubbles that leave the frame are removed from the world and the page. Add a
temporary counter on screen showing how many were cleared.
Test: clear 20 bubbles in a row; the page does not slow down; no leftover
elements in the page (check with the browser dev tools).

### Step 5: Stress and feel test
Temporary "flood" button that spawns 60-100 bubbles quickly. Tune gravity,
friction, bounciness, bubble weight and drag strength until it feels good.
Measure on a real phone whether it holds a smooth framerate.
Report back: what number of bubbles is still smooth?

## Out of scope for now
- Chat screen, Becky, story, choices
- The shattering of Becky's message (a separate scripted effect, planned later)
- Sound, haptics, fancy graphics
- Pausing physics when the tab is hidden (add later)

## Open questions for the user
1. Should a bubble be flickable only sideways/up, or in any direction
   including down? (default: any direction, only side and top exits remove it)
2. Is a floor OK during the intro, or should messages be able to fall off the
   bottom as well? (default: floor, so the flood can fill the screen)
3. Any specific look for the men's bubbles (color, tail shape, name label)?
   (default: simple colored bubbles, restyle later)
