// Step 2: message bubbles (physics prototype)
// Goal: spawn styled message bubbles of varying size/text that fall and pile up.
// This file is intentionally small and separate from the main app.

import { placeholderMessages } from "../data/messages.js";

// Matter.js is loaded globally by the <script> tag in physics-test.html,
// so we read it from window.
const { Engine, Bodies, Body, World } = window.Matter;

const playArea = document.getElementById("play-area");
const spawnButton = document.getElementById("spawn-button");

// --- 1. Create the physics engine ---
const engine = Engine.create();
engine.enableSleeping = true; // lets the pile settle and saves CPU (performance)
const world = engine.world;

// --- 2. Measure the play area ---
// We need pixel sizes to place the floor and to spawn bubbles inside the frame.
const areaWidth = playArea.clientWidth;
const areaHeight = playArea.clientHeight;

// --- 3. Create the floor ---
// A static body does not move; it just blocks other bodies.
// Matter.js positions bodies by their CENTER, so we place the floor's center
// just below the bottom edge (half its height below areaHeight).
const wallThickness = 60;
const floor = Bodies.rectangle(
  areaWidth / 2,
  areaHeight + wallThickness / 2,
  areaWidth + wallThickness * 2,
  wallThickness,
  { isStatic: true, label: "floor" }
);

World.add(world, floor);

// --- 4. Track bubbles ---
// Each entry keeps the physics body and the visible DOM element together,
// plus the size we used (so we can line them up when rendering).
const bubbles = [];
const MAX_BUBBLES = 40; // cap for performance (plan: start with 40)

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function spawnMessage() {
  // Simple cap: if we already have many bubbles, remove the oldest one.
  // (Step 4 will add proper removal when bubbles leave the frame.)
  if (bubbles.length >= MAX_BUBBLES) {
    const oldest = bubbles.shift();
    World.remove(world, oldest.body);
    oldest.el.remove();
  }

  const text = randomFrom(placeholderMessages);

  // Create the visible element first so we can measure its real height.
  const el = document.createElement("div");
  el.className = "message-bubble";
  el.textContent = text;

  // Vary width by message length so the pile looks organic.
  const width = Math.max(130, Math.min(290, 70 + text.length * 9));
  el.style.width = width + "px";
  playArea.appendChild(el);

  const height = el.offsetHeight || 56;

  // Spawn above the visible area at a random horizontal position.
  // Keep the whole bubble inside the left/right edges.
  const margin = width / 2 + 12;
  const minX = margin;
  const maxX = Math.max(minX, areaWidth - margin);
  const x = minX + Math.random() * (maxX - minX);
  const y = -height - 30 - Math.random() * 140;

  const body = Bodies.rectangle(x, y, width, height, {
    label: "message",
    restitution: 0.2, // a little bounce, not too much
    friction: 0.8,
    frictionAir: 0.02,
  });

  // Slight random tilt and spin so it tumbles instead of falling flat.
  Body.setAngle(body, (Math.random() - 0.5) * 0.7);
  Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.1);

  World.add(world, body);
  bubbles.push({ body, el, width, height });
}

// --- 5. Sync DOM elements to physics bodies ---
// Matter.js gives us the body's center (position.x, position.y) and rotation
// (angle, in radians). Our CSS places each div's top-left corner at (0,0),
// so we shift by half the element size to line the centers up.
function render() {
  for (const bubble of bubbles) {
    const { x, y } = bubble.body.position;
    const angle = bubble.body.angle;
    bubble.el.style.transform =
      `translate(${x - bubble.width / 2}px, ${y - bubble.height / 2}px) rotate(${angle}rad)`;
    bubble.el.style.visibility = "visible";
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

  render();
  requestAnimationFrame(tick);
}

// Wire up the temporary spawn button (Step 2).
spawnButton.addEventListener("click", spawnMessage);

// Drop a few messages to start so the screen isn't empty.
for (let i = 0; i < 3; i += 1) {
  spawnMessage();
}

requestAnimationFrame(tick);
