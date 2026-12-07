// Step 2: message bubbles (physics prototype)
// Goal: spawn styled message bubbles of varying size/text that fall and pile up.
// This file is intentionally small and separate from the main app.

import { placeholderMessages } from "../data/messages.js";

// Matter.js is loaded globally by the <script> tag in physics-test.html,
// so we read it from window.
const { Engine, Bodies, Body, World, Sleeping, Events } = window.Matter;

const playArea = document.getElementById("play-area");
const spawnButton = document.getElementById("spawn-button");
const floodButton = document.getElementById("flood-button");
const clearedCountEl = document.getElementById("cleared-count");

// --- 1. Create the physics engine ---
const engine = Engine.create();
engine.enableSleeping = true; // lets the pile settle and saves CPU (performance)
const world = engine.world;

// --- 2. Measure the play area ---
// We need pixel sizes to place the floor and to spawn bubbles inside the frame.
const areaWidth = playArea.clientWidth;
const areaHeight = playArea.clientHeight;

// --- 3. Create the floor and side walls ---
// Static bodies do not move; they just block other bodies.
// Matter.js positions bodies by their CENTER, so we place each wall's center
// just outside the visible edge (half its thickness outside).
//
// Collision categories let us control what bumps into what. Side walls block
// normal bubbles, but a bubble being dragged/flicked (Step 3) can be set to
// ignore CAT_SIDE_WALL so it can still be thrown out of the frame.
const CAT_BUBBLE = 0x0001;
const CAT_SIDE_WALL = 0x0002;
const CAT_FLOOR = 0x0004;

const wallThickness = 60;
const floor = Bodies.rectangle(
  areaWidth / 2,
  areaHeight + wallThickness / 2,
  areaWidth + wallThickness * 2,
  wallThickness,
  { isStatic: true, label: "floor", collisionFilter: { category: CAT_FLOOR } }
);

const leftWall = Bodies.rectangle(
  -wallThickness / 2,
  areaHeight / 2,
  wallThickness,
  areaHeight + wallThickness * 2,
  { isStatic: true, label: "wall-left", collisionFilter: { category: CAT_SIDE_WALL } }
);

const rightWall = Bodies.rectangle(
  areaWidth + wallThickness / 2,
  areaHeight / 2,
  wallThickness,
  areaHeight + wallThickness * 2,
  { isStatic: true, label: "wall-right", collisionFilter: { category: CAT_SIDE_WALL } }
);

World.add(world, [floor, leftWall, rightWall]);

// --- 4. Track bubbles ---
// Each entry keeps the physics body and the visible DOM element together,
// plus the size we used (so we can line them up when rendering).
const bubbles = [];
const MAX_BUBBLES = 100; // raised for Step 5 stress test (plan: start with 40, test higher)
let clearedCount = 0;

// Track which bubbles are currently grabbed (for dragging, Step 3).
// A Map lets us support multiple pointers (e.g. two fingers on two bubbles).
const activeDrags = new Map(); // pointerId -> { bubble, offset, history }

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function updateClearedCount() {
  clearedCountEl.textContent = String(clearedCount);
}

function removeBubble(bubble, { countAsCleared = false } = {}) {
  // If the user is dragging this bubble, release the drag first.
  for (const [pointerId, drag] of activeDrags.entries()) {
    if (drag.bubble === bubble) {
      bubble.el.classList.remove("is-dragging");
      activeDrags.delete(pointerId);
    }
  }

  const index = bubbles.indexOf(bubble);
  if (index !== -1) bubbles.splice(index, 1);

  World.remove(world, bubble.body);
  bubble.el.remove();

  if (countAsCleared) {
    clearedCount += 1;
    updateClearedCount();
  }
}

// Horizontal spawn range: the whole bubble stays inside the play area edges.
// Both the one-shot button and the flood use this exact function, so the
// left/right spawn bounds are always identical.
function spawnXForWidth(width, liveWidth) {
  const margin = width / 2 + 12;
  const minX = margin;
  const maxX = Math.max(minX, liveWidth - margin);
  return minX + Math.random() * (maxX - minX);
}

// Man chat-bubble PNGs (prepared graphics). Pick a size based on message length.
const MAN_BUBBLE_VARIANTS = [
  { name: "short", src: "assets/chat-bubbles/Chatbubble-Man-short.png", imgWidth: 283, imgHeight: 123, maxChars: 10, displayWidth: 180 },
  { name: "long", src: "assets/chat-bubbles/Chatbubble-Man-long.png", imgWidth: 638, imgHeight: 123, maxChars: 28, displayWidth: 320 },
  { name: "big", src: "assets/chat-bubbles/Chatbubble-man-big.png", imgWidth: 658, imgHeight: 242, maxChars: Infinity, displayWidth: 320 },
];

function pickBubbleVariant(text) {
  for (const variant of MAN_BUBBLE_VARIANTS) {
    if (text.length <= variant.maxChars) return variant;
  }
  return MAN_BUBBLE_VARIANTS[MAN_BUBBLE_VARIANTS.length - 1];
}

function spawnMessage({ spawnSpread = 140 } = {}) {
  // Simple cap: if we already have many bubbles, remove the oldest one.
  // This is just a safety cap (not a "cleared" message).
  if (bubbles.length >= MAX_BUBBLES) {
    const oldest = bubbles[0];
    if (oldest) removeBubble(oldest, { countAsCleared: false });
  }

  const text = randomFrom(placeholderMessages);
  const variant = pickBubbleVariant(text);

  // Scale the PNG to a display size while preserving its aspect ratio.
  const width = variant.displayWidth;
  const height = Math.round(width * (variant.imgHeight / variant.imgWidth));

  // Create the visible element. The PNG provides the bubble shape; text sits on top.
  const el = document.createElement("div");
  el.className = "message-bubble";
  el.style.width = width + "px";
  el.style.height = height + "px";

  const img = document.createElement("img");
  img.className = "bubble-img";
  img.src = variant.src;
  img.alt = "";
  img.draggable = false;
  el.appendChild(img);

  const textEl = document.createElement("span");
  textEl.className = "bubble-text";
  textEl.textContent = text;
  el.appendChild(textEl);

  playArea.appendChild(el);

  // Spawn above the visible area at a random horizontal position.
  // Measure the play area live so the bounds always match its real size.
  const liveWidth = playArea.clientWidth || areaWidth;
  const x = spawnXForWidth(width, liveWidth);
  const y = -height - 30 - Math.random() * spawnSpread;

  const body = Bodies.rectangle(x, y, width, height, {
    label: "message",
    restitution: 0.2, // a little bounce, not too much
    friction: 0.8,
    frictionAir: 0.02,
    // Collide with other bubbles and with both the floor and the side walls.
    // While dragged, we temporarily remove CAT_SIDE_WALL so it can be thrown out.
    collisionFilter: {
      category: CAT_BUBBLE,
      mask: CAT_BUBBLE | CAT_SIDE_WALL | CAT_FLOOR,
    },
  });

  // Slight random tilt and spin so it tumbles instead of falling flat.
  Body.setAngle(body, (Math.random() - 0.5) * 0.7);
  Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.1);

  World.add(world, body);

  const bubble = { body, el, width, height, renderedSleeping: false };
  // Link the body back to the bubble so collision handlers can find it.
  body.plugin.bubble = bubble;
  bubbles.push(bubble);

  // Pointer Events work for both touch and mouse.
  el.addEventListener("pointerdown", (event) => startDrag(event, bubble));
}

// --- 5. Drag and flick (Pointer Events) ---
// The grabbed bubble follows the pointer. On release we give it the pointer's
// velocity so it can be flicked away. While dragging it ignores side walls
// (so it can be thrown out of the frame) but still collides with other bubbles.
function getPointerPos(event) {
  const rect = playArea.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function startDrag(event, bubble) {
  // Only primary button for mouse; touch has button 0 too.
  if (event.button !== 0) return;
  // Don't grab the same bubble twice, and don't steal another pointer's bubble.
  if (activeDrags.has(event.pointerId)) return;
  for (const drag of activeDrags.values()) {
    if (drag.bubble === bubble) return;
  }

  event.preventDefault();

  const pos = getPointerPos(event);
  const drag = {
    bubble,
    offset: {
      x: pos.x - bubble.body.position.x,
      y: pos.y - bubble.body.position.y,
    },
    history: [{ x: pos.x, y: pos.y, time: performance.now() }],
  };

  activeDrags.set(event.pointerId, drag);

  // Wake it up and make it follow the finger smoothly (no gravity while held).
  Sleeping.set(bubble.body, false);
  Body.setVelocity(bubble.body, { x: 0, y: 0 });
  Body.setAngularVelocity(bubble.body, 0);
  Body.setStatic(bubble.body, true);

  // Let the grabbed bubble pass through side walls so it can be flicked out.
  // Floor and other bubbles still collide normally.
  bubble.body.collisionFilter.mask = CAT_BUBBLE | CAT_FLOOR;

  bubble.el.classList.add("is-dragging");
  bubble.el.setPointerCapture(event.pointerId);
}

function recordDragPoint(drag, pos) {
  drag.history.push({ x: pos.x, y: pos.y, time: performance.now() });
  // Keep only the last ~100ms of movement for velocity calculation.
  const cutoff = performance.now() - 100;
  while (drag.history.length > 2 && drag.history[0].time < cutoff) {
    drag.history.shift();
  }
}

function isDraggedBubble(bubble) {
  return bubble.el.classList.contains("is-dragging");
}

function allowBubbleToEscape(bubble) {
  // Remove side-wall collisions so this bubble can leave the frame.
  bubble.body.collisionFilter.mask = CAT_BUBBLE | CAT_FLOOR;
  Sleeping.set(bubble.body, false);
  bubble.renderedSleeping = false;
}

// If a dragged (or already escaping) bubble hits another bubble, that other
// bubble should also be able to fly out past the side barriers.
Events.on(engine, "collisionStart", (event) => {
  for (const pair of event.pairs) {
    const a = pair.bodyA.plugin && pair.bodyA.plugin.bubble;
    const b = pair.bodyB.plugin && pair.bodyB.plugin.bubble;
    if (!a || !b) continue;

    const aEscaping = isDraggedBubble(a) || (a.body.collisionFilter.mask & CAT_SIDE_WALL) === 0;
    const bEscaping = isDraggedBubble(b) || (b.body.collisionFilter.mask & CAT_SIDE_WALL) === 0;

    if (aEscaping) allowBubbleToEscape(b);
    if (bEscaping) allowBubbleToEscape(a);
  }
});

function moveDrag(event) {
  const drag = activeDrags.get(event.pointerId);
  if (!drag) return;

  const pos = getPointerPos(event);
  const nextX = pos.x - drag.offset.x;
  const nextY = pos.y - drag.offset.y;

  // Move the static body directly to the pointer position.
  Body.setPosition(drag.bubble.body, { x: nextX, y: nextY });
  Body.setVelocity(drag.bubble.body, { x: 0, y: 0 });
  recordDragPoint(drag, pos);
}

function endDrag(event) {
  const drag = activeDrags.get(event.pointerId);
  if (!drag) return;

  const { bubble, history } = drag;
  bubble.el.classList.remove("is-dragging");
  activeDrags.delete(event.pointerId);

  // Calculate flick velocity from recent pointer movement.
  let velocity = { x: 0, y: 0 };
  if (history.length >= 2) {
    const first = history[0];
    const last = history[history.length - 1];
    const dt = Math.max(1, last.time - first.time);
    // Scale from pixels/ms to Matter.js velocity units (tuned for feel).
    const scale = 0.22;
    velocity = {
      x: ((last.x - first.x) / dt) * scale * frameDuration,
      y: ((last.y - first.y) / dt) * scale * frameDuration,
    };
  }

  // Make it dynamic again so physics takes over, then apply the flick.
  Body.setStatic(bubble.body, false);
  Body.setVelocity(bubble.body, velocity);
  // Small spin based on horizontal flick.
  Body.setAngularVelocity(bubble.body, velocity.x * 0.03);
  Sleeping.set(bubble.body, false);

  // If the bubble was dropped gently inside the play area, restore side walls
  // so it stays in the pile. If it was flicked hard/outward, leave side walls
  // off so it can fly out of the frame (Step 4 will remove it).
  const speed = Math.hypot(velocity.x, velocity.y);
  const insideX = bubble.body.position.x > 0 && bubble.body.position.x < areaWidth;
  const insideY = bubble.body.position.y > -50 && bubble.body.position.y < areaHeight;
  const droppedGentlyInside = speed < 4 && insideX && insideY;

  bubble.body.collisionFilter.mask = droppedGentlyInside
    ? CAT_BUBBLE | CAT_SIDE_WALL | CAT_FLOOR
    : CAT_BUBBLE | CAT_FLOOR;
}

// Listen on the play area so we keep tracking even if the pointer moves fast.
playArea.addEventListener("pointermove", moveDrag);
playArea.addEventListener("pointerup", endDrag);
playArea.addEventListener("pointercancel", endDrag);

function isOffscreen(bubble) {
  const { x, y } = bubble.body.position;
  const margin = Math.max(bubble.width, bubble.height) + 80;
  return (
    x < -margin ||
    x > areaWidth + margin ||
    y < -margin ||
    y > areaHeight + margin
  );
}

function cleanupOffscreenBubbles() {
  // Collect first, then remove, so we don't modify the array while looping.
  const toRemove = [];
  for (const bubble of bubbles) {
    if (isOffscreen(bubble)) toRemove.push(bubble);
  }
  for (const bubble of toRemove) {
    removeBubble(bubble, { countAsCleared: true });
  }
}

// --- 6. Sync DOM elements to physics bodies ---
// Matter.js gives us the body's center (position.x, position.y) and rotation
// (angle, in radians). Our CSS places each div's top-left corner at (0,0),
// so we shift by half the element size to line the centers up.
function render() {
  for (const bubble of bubbles) {
    const isDragged = bubble.body.isStatic && bubble.el.classList.contains("is-dragging");
    const sleeping = bubble.body.isSleeping;
    // Sleeping bodies don't move, so skip DOM work. We still render once
    // when a bubble becomes sleeping to capture its final position.
    // Always render the dragged bubble.
    if (!isDragged && sleeping && bubble.renderedSleeping) continue;

    const { x, y } = bubble.body.position;
    const angle = bubble.body.angle;
    // translate3d uses GPU compositing on mobile (smoother than translate).
    bubble.el.style.transform =
      `translate3d(${x - bubble.width / 2}px, ${y - bubble.height / 2}px, 0) rotate(${angle}rad)`;
    bubble.el.style.visibility = "visible";
    bubble.renderedSleeping = isDragged ? false : sleeping;
  }
}

// --- 6. Run the simulation ---
const frameDuration = 1000 / 60;
let lastTime = performance.now();

function tick(now) {
  const delta = now - lastTime;
  lastTime = now;

  // Step the physics. We cap the delta so a hidden/slow frame doesn't
  // launch bodies through the floor.
  Engine.update(engine, Math.min(delta, frameDuration * 2));

  // Remove bubbles that were thrown/knocked out of the visible play area.
  cleanupOffscreenBubbles();

  render();
  requestAnimationFrame(tick);
}

// Flood count: lighter on phones/tablets with touch (weaker devices).
const isCoarsePointer =
  window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
const floodCount = isCoarsePointer ? 60 : 80;
floodButton.textContent = `Flood (${floodCount})`;

function spawnFlood(count) {
  // Spawn over time (not all in one frame) so it doesn't freeze on spawn.
  // The wider vertical spread keeps bubbles from spawning on top of each
  // other and being shoved sideways outside the normal spawn bounds.
  let spawned = 0;
  const batchSize = 2;
  const interval = setInterval(() => {
    for (let i = 0; i < batchSize && spawned < count; i += 1) {
      spawnMessage({ spawnSpread: 600 });
      spawned += 1;
    }
    if (spawned >= count) clearInterval(interval);
  }, 50);
}

// Wire up temporary buttons.
spawnButton.addEventListener("click", () => spawnMessage());
floodButton.addEventListener("click", () => spawnFlood(floodCount));

updateClearedCount();

// Drop a few messages to start so the screen isn't empty.
for (let i = 0; i < 3; i += 1) {
  spawnMessage();
}

requestAnimationFrame(tick);
