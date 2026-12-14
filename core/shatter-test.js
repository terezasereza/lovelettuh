import { shatterBubble, shatterScreenShake } from "./shatter.js";
import { placeholderMessages } from "../data/messages.js";

const playArea = document.getElementById("play-area");
const shatterButton = document.getElementById("shatter-button");
const floodButton = document.getElementById("flood-button");
const resetButton = document.getElementById("reset-button");

const { Engine, Bodies, Body, World, Events } = window.Matter;

let engine = null;
let world = null;
let rafId = null;
let shatterResult = null;
let bubbles = []; // simple flood bubbles for the standalone engine
let running = false;
let targetBody = null;
let targetCollisionHandler = null;
let floodTimer = null;

const CAT_BUBBLE = 0x0001;
const CAT_WALL = 0x0002;
const CAT_FLOOR = 0x0004;
const CAT_TARGET = 0x0008;

function stopAll() {
  running = false;
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  if (floodTimer) { clearInterval(floodTimer); floodTimer = null; }
  if (engine && targetCollisionHandler) {
    Events.off(engine, "collisionStart", targetCollisionHandler);
  }
  targetCollisionHandler = null;
  if (shatterResult) { shatterResult.destroy(); shatterResult = null; }
  // remove any leftover pieces/bubbles/targets
  playArea.querySelectorAll(".message-bubble, .shatter-piece, .chat-bubble-target").forEach((el) => el.remove());
  bubbles = [];
  if (engine) { World.clear(engine.world, false); Engine.clear(engine); }
  engine = null;
  world = null;
  targetBody = null;
}

function makeEngine() {
  engine = Engine.create();
  engine.enableSleeping = true;
  world = engine.world;
  const w = playArea.clientWidth;
  const h = playArea.clientHeight;
  const t = 60;
  const floor = Bodies.rectangle(w / 2, h + t / 2, w + t * 2, t, { isStatic: true, label: "floor", collisionFilter: { category: CAT_FLOOR } });
  const left = Bodies.rectangle(-t / 2, h / 2, t, h + t * 2, { isStatic: true, label: "wall", collisionFilter: { category: CAT_WALL } });
  const right = Bodies.rectangle(w + t / 2, h / 2, t, h + t * 2, { isStatic: true, label: "wall", collisionFilter: { category: CAT_WALL } });
  World.add(world, [floor, left, right]);
  return { w, h };
}

function spawnSimpleBubble(text) {
  const w = text.length > 20 ? 220 : text.length > 10 ? 160 : 120;
  const h = text.length > 28 ? 90 : 58;
  const el = document.createElement("div");
  el.className = "message-bubble is-plain";
  el.style.width = w + "px";
  el.style.height = h + "px";
  el.style.visibility = "visible";
  const span = document.createElement("span");
  span.className = "bubble-text";
  span.textContent = text;
  el.appendChild(span);
  playArea.appendChild(el);

  const areaW = playArea.clientWidth;
  const x = 40 + Math.random() * Math.max(40, areaW - 80);
  const y = -h - 20 - Math.random() * 400;
  const body = Bodies.rectangle(x, y, w, h, {
    restitution: 0.2, friction: 0.8, frictionAir: 0.02,
    collisionFilter: { category: CAT_BUBBLE, mask: CAT_BUBBLE | CAT_WALL | CAT_FLOOR | CAT_TARGET },
  });
  Body.setAngle(body, (Math.random() - 0.5) * 0.6);
  Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.08);
  World.add(world, body);
  const bubble = { el, body, width: w, height: h };
  body.plugin = { bubble };
  bubbles.push(bubble);
  return bubble;
}

function renderBubbles() {
  for (const b of bubbles) {
    const { x, y } = b.body.position;
    const angle = b.body.angle;
    b.el.style.transform = `translate(${x - b.width / 2}px, ${y - b.height / 2}px) rotate(${angle}rad)`;
  }
}

function startLoop() {
  running = true;
  let last = performance.now();
  function tick(now) {
    if (!running) return;
    const dt = Math.min(now - last, 1000 / 30);
    last = now;
    Engine.update(engine, dt);
    renderBubbles();
    if (shatterResult) shatterResult.render();
    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);
}

function placeTarget() {
  // (re)create the target bubble in the play area.
  playArea.querySelectorAll(".chat-bubble-target").forEach((el) => el.remove());
  const el = document.createElement("div");
  el.className = "chat-bubble-target";
  el.id = "target-bubble";
  el.innerHTML = '<span class="chat-bubble-target-text">Saturday, 7pm, Caf\u00e9 Luna</span>';
  playArea.appendChild(el);
  return el;
}

function addTargetBody(targetEl) {
  // Create a static physics body matching the target's position so falling
  // messages can collide with it and trigger the shatter.
  const areaRect = playArea.getBoundingClientRect();
  const r = targetEl.getBoundingClientRect();
  const x = r.left - areaRect.left + r.width / 2;
  const y = r.top - areaRect.top + r.height / 2;
  targetBody = Bodies.rectangle(x, y, r.width, r.height, {
    isStatic: true,
    label: "shatter-target",
    collisionFilter: { category: CAT_TARGET, mask: CAT_BUBBLE },
  });
  targetBody.plugin = { isTarget: true };
  World.add(world, targetBody);
  return targetBody;
}

function triggerShatter() {
  const target = document.getElementById("target-bubble");
  if (!target || shatterResult) return false;
  if (targetBody && world) {
    World.remove(world, targetBody);
    targetBody = null;
  }
  if (engine && targetCollisionHandler) {
    Events.off(engine, "collisionStart", targetCollisionHandler);
    targetCollisionHandler = null;
  }
  shatterScreenShake(document.querySelector(".proto-app"));
  shatterResult = shatterBubble(target, { world, container: playArea });
  return true;
}

function armCollisionShatter() {
  // Shatter when a falling message collides with the target bubble.
  targetCollisionHandler = (event) => {
    if (!targetBody || shatterResult) return;
    for (const pair of event.pairs) {
      const a = pair.bodyA;
      const b = pair.bodyB;
      const hitTarget = (a === targetBody || b === targetBody);
      if (!hitTarget) continue;
      const other = a === targetBody ? b : a;
      // Only react to actual flood bubbles (not walls/floor).
      if (other && other.plugin && other.plugin.bubble) {
        triggerShatter();
        return;
      }
    }
  };
  Events.on(engine, "collisionStart", targetCollisionHandler);
}

function reset() {
  stopAll();
  placeTarget();
}

function doManualShatter() {
  // Manual button: reset to a clean target then shatter immediately.
  stopAll();
  placeTarget();
  makeEngine();
  startLoop();
  requestAnimationFrame(() => triggerShatter());
}

function doFloodAndShatter() {
  reset();
  makeEngine();
  const target = document.getElementById("target-bubble");
  addTargetBody(target);
  armCollisionShatter();

  // Spawn flood bubbles over time; the shatter happens on first collision.
  const total = 70;
  let spawned = 0;
  floodTimer = setInterval(() => {
    for (let i = 0; i < 4 && spawned < total; i += 1) {
      const text = placeholderMessages[spawned % placeholderMessages.length];
      spawnSimpleBubble(text);
      spawned += 1;
    }
    if (spawned >= total) {
      clearInterval(floodTimer);
      floodTimer = null;
    }
  }, 60);
  startLoop();
}

shatterButton.addEventListener("click", doManualShatter);
floodButton.addEventListener("click", doFloodAndShatter);
resetButton.addEventListener("click", reset);

// initial state
placeTarget();
