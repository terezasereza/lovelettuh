import { assets } from "../data/assets.js";
import { placeholderMessages } from "../data/messages.js";

const { Engine, Bodies, Body, World, Sleeping, Events } = window.Matter;

const CAT_BUBBLE = 0x0001;
const CAT_SIDE_WALL = 0x0002;
const CAT_FLOOR = 0x0004;
const FRAME_DURATION = 1000 / 60;
const activeFloods = new Set();

// Freeze/unfreeze every running flood (used for the shatter cutscene hit-stop).
export function setFloodPhysicsPaused(paused) {
  for (const flood of activeFloods) flood.setPaused(paused);
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function pickVariant() {
  // Fallback: plain bubble when no graphic variants are configured.
  return { name: "fallback", src: "" };
}

function getPointerPos(event, container) {
  const rect = container.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

export function startFlood(container, options = {}) {
  if (!container) throw new Error("startFlood: container is required");

  const {
    messages = placeholderMessages,
    maxBubbles = 100,
    spawnCount = 0, // 0 = don't auto-spawn a fixed flood (manual/continuous)
    spawnIntervalMs = 50,
    spawnBatchSize = 2,
    spawnSpread = 140,
    floodSpawnSpread = 600,
    bubbleVariants = (assets.chatBubbles && assets.chatBubbles.man) || [],
    specialBubbles = [], // [{ text, senderId, color, spawnIndex, tappable, canEscape }]
    onBubbleCleared = null,
    onSpecialTapped = null,
    onFull = null,
    onCollision = null, // optional (pair, api) => void
    onTick = null, // optional () => void, called each frame after render
  } = options;

  // --- engine + world ---
  const engine = Engine.create();
  engine.enableSleeping = true;
  const world = engine.world;

  // Measure the container. We use its current size; the caller should size it.
  let areaWidth = container.clientWidth;
  let areaHeight = container.clientHeight;

  // --- walls ---
  const wallThickness = 60;
  let floor = null;
  let leftWall = null;
  let rightWall = null;

  function buildWalls(width, height) {
    if (floor) World.remove(world, [floor, leftWall, rightWall]);
    floor = Bodies.rectangle(
      width / 2,
      height + wallThickness / 2,
      width + wallThickness * 2,
      wallThickness,
      { isStatic: true, label: "floor", collisionFilter: { category: CAT_FLOOR } }
    );
    leftWall = Bodies.rectangle(
      -wallThickness / 2,
      height / 2,
      wallThickness,
      height + wallThickness * 2,
      { isStatic: true, label: "wall-left", collisionFilter: { category: CAT_SIDE_WALL } }
    );
    rightWall = Bodies.rectangle(
      width + wallThickness / 2,
      height / 2,
      wallThickness,
      height + wallThickness * 2,
      { isStatic: true, label: "wall-right", collisionFilter: { category: CAT_SIDE_WALL } }
    );
    World.add(world, [floor, leftWall, rightWall]);
  }

  buildWalls(areaWidth, areaHeight);

  // --- state ---
  const bubbles = [];
  const activeDrags = new Map(); // pointerId -> { bubble, offset, history }
  let clearedCount = 0;
  let spawnedCount = 0;
  let floodTimer = null;
  let rafId = null;
  let lastTime = performance.now();
  let running = true;
  let paused = false;
  let fullFired = false;
  let handle = null;

  // Special bubbles keyed by the spawn index (1-based count of spawns).
  const specialsByIndex = new Map();
  for (const special of specialBubbles) {
    if (special && typeof special.spawnIndex === "number") {
      specialsByIndex.set(special.spawnIndex, special);
    }
  }

  function emitCleared(bubble) {
    clearedCount += 1;
    if (typeof onBubbleCleared === "function") {
      onBubbleCleared({ clearedCount, bubble: publicBubble(bubble) });
    }
  }

  function publicBubble(bubble) {
    return {
      id: bubble.id,
      senderId: bubble.senderId,
      text: bubble.text,
      special: bubble.special || null,
    };
  }

  function removeBubble(bubble, { countAsCleared = false } = {}) {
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
    if (countAsCleared) emitCleared(bubble);
  }

  function spawnXForWidth(width, liveWidth) {
    const margin = width / 2 + 12;
    const minX = margin;
    const maxX = Math.max(minX, liveWidth - margin);
    return minX + Math.random() * (maxX - minX);
  }

  function isDraggedBubble(bubble) {
    return bubble.el.classList.contains("is-dragging");
  }

  function isPinnedBubble(bubble) {
    return !!(bubble.special && bubble.special.canEscape === false);
  }

  function rotatedExtents(width, height, angle) {
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    return {
      hx: cos * (width / 2) + sin * (height / 2),
      hy: sin * (width / 2) + cos * (height / 2),
    };
  }

  function getContainmentBounds(bubble) {
    const liveWidth = container.clientWidth || areaWidth;
    const liveHeight = container.clientHeight || areaHeight;
    let { hx, hy } = rotatedExtents(bubble.width, bubble.height, bubble.body.angle);
    // If rotation makes the bubble too large to fit, straighten it so it can.
    if (hx * 2 > liveWidth || hy * 2 > liveHeight) {
      Body.setAngle(bubble.body, 0);
      Body.setAngularVelocity(bubble.body, 0);
      hx = bubble.width / 2;
      hy = bubble.height / 2;
    }
    const fitsX = hx * 2 <= liveWidth;
    const fitsY = hy * 2 <= liveHeight;
    return {
      minX: fitsX ? hx : liveWidth / 2,
      maxX: fitsX ? liveWidth - hx : liveWidth / 2,
      minY: fitsY ? hy : liveHeight / 2,
      maxY: fitsY ? liveHeight - hy : liveHeight / 2,
    };
  }

  function clampPinnedBubble(bubble) {
    if (!isPinnedBubble(bubble)) return;
    const bounds = getContainmentBounds(bubble);
    const body = bubble.body;
    const pos = body.position;
    const x = Math.min(bounds.maxX, Math.max(bounds.minX, pos.x));
    const y = Math.min(bounds.maxY, Math.max(bounds.minY, pos.y));
    const clampedX = x !== pos.x;
    const clampedY = y !== pos.y;
    if (!clampedX && !clampedY) return;

    if (!body.isStatic) {
      Body.setVelocity(body, {
        x: clampedX ? 0 : body.velocity.x,
        y: clampedY ? 0 : body.velocity.y,
      });
      Sleeping.set(body, false);
    }
    Body.setPosition(body, { x, y });
    bubble.renderedSleeping = false;
  }

  function allowBubbleToEscape(bubble) {
    if (isPinnedBubble(bubble)) return;
    bubble.body.collisionFilter.mask = CAT_BUBBLE | CAT_FLOOR;
    Sleeping.set(bubble.body, false);
    bubble.renderedSleeping = false;
  }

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
    const toRemove = [];
    for (const bubble of bubbles) {
      if (isPinnedBubble(bubble)) continue;
      if (isOffscreen(bubble)) toRemove.push(bubble);
    }
    for (const bubble of toRemove) {
      removeBubble(bubble, { countAsCleared: true });
    }
  }

  function recordDragPoint(drag, pos) {
    drag.history.push({ x: pos.x, y: pos.y, time: performance.now() });
    const cutoff = performance.now() - 100;
    while (drag.history.length > 2 && drag.history[0].time < cutoff) {
      drag.history.shift();
    }
  }

  function startDrag(event, bubble) {
    if (!running) return;
    if (event.button !== 0) return;
    if (activeDrags.has(event.pointerId)) return;
    for (const drag of activeDrags.values()) {
      if (drag.bubble === bubble) return;
    }
    event.preventDefault();

    const pos = getPointerPos(event, container);
    const drag = {
      bubble,
      offset: { x: pos.x - bubble.body.position.x, y: pos.y - bubble.body.position.y },
      history: [{ x: pos.x, y: pos.y, time: performance.now() }],
      startPos: { x: pos.x, y: pos.y },
      moved: false,
    };
    activeDrags.set(event.pointerId, drag);

    Sleeping.set(bubble.body, false);
    Body.setVelocity(bubble.body, { x: 0, y: 0 });
    Body.setAngularVelocity(bubble.body, 0);
    Body.setStatic(bubble.body, true);

    // A non-escapable special stays inside the walls even when grabbed.
    if (!isPinnedBubble(bubble)) {
      bubble.body.collisionFilter.mask = CAT_BUBBLE | CAT_FLOOR;
    } else {
      bubble.body.collisionFilter.mask = CAT_BUBBLE | CAT_SIDE_WALL | CAT_FLOOR;
    }

    bubble.el.classList.add("is-dragging");
    bubble.el.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    const drag = activeDrags.get(event.pointerId);
    if (!drag) return;
    const pos = getPointerPos(event, container);
    const dx = pos.x - drag.startPos.x;
    const dy = pos.y - drag.startPos.y;
    if (Math.hypot(dx, dy) > 8) drag.moved = true;
    let nextX = pos.x - drag.offset.x;
    let nextY = pos.y - drag.offset.y;
    if (isPinnedBubble(drag.bubble)) {
      const bounds = getContainmentBounds(drag.bubble);
      nextX = Math.min(bounds.maxX, Math.max(bounds.minX, nextX));
      nextY = Math.min(bounds.maxY, Math.max(bounds.minY, nextY));
    }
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

    // Tap detection: small movement and quick release -> tap, not flick.
    const elapsed = performance.now() - history[0].time;
    const isTap = !drag.moved && elapsed < 350;
    if (isTap && bubble.special && bubble.special.tappable && typeof onSpecialTapped === "function") {
      // Put the bubble back to normal physics state before reporting the tap.
      Body.setStatic(bubble.body, false);
      Sleeping.set(bubble.body, false);
      bubble.body.collisionFilter.mask = CAT_BUBBLE | CAT_SIDE_WALL | CAT_FLOOR;
      onSpecialTapped(publicBubble(bubble));
      return;
    }

    let velocity = { x: 0, y: 0 };
    if (history.length >= 2) {
      const first = history[0];
      const last = history[history.length - 1];
      const dt = Math.max(1, last.time - first.time);
      const scale = 0.22;
      velocity = {
        x: ((last.x - first.x) / dt) * scale * FRAME_DURATION,
        y: ((last.y - first.y) / dt) * scale * FRAME_DURATION,
      };
    }

    Body.setStatic(bubble.body, false);
    Body.setVelocity(bubble.body, velocity);
    Body.setAngularVelocity(bubble.body, velocity.x * 0.03);
    Sleeping.set(bubble.body, false);

    const speed = Math.hypot(velocity.x, velocity.y);
    const insideX = bubble.body.position.x > 0 && bubble.body.position.x < areaWidth;
    const insideY = bubble.body.position.y > -50 && bubble.body.position.y < areaHeight;
    const droppedGentlyInside = speed < 4 && insideX && insideY;

    if (isPinnedBubble(bubble)) {
      bubble.body.collisionFilter.mask = CAT_BUBBLE | CAT_SIDE_WALL | CAT_FLOOR;
    } else {
      bubble.body.collisionFilter.mask = droppedGentlyInside
        ? CAT_BUBBLE | CAT_SIDE_WALL | CAT_FLOOR
        : CAT_BUBBLE | CAT_FLOOR;
    }
  }

  function onPointerMove(event) { moveDrag(event); }
  function onPointerUp(event) { endDrag(event); }
  function onPointerCancel(event) { endDrag(event); }

  container.addEventListener("pointermove", onPointerMove);
  container.addEventListener("pointerup", onPointerUp);
  container.addEventListener("pointercancel", onPointerCancel);

  function handleResize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;
    if (width !== areaWidth || height !== areaHeight) {
      areaWidth = width;
      areaHeight = height;
      buildWalls(areaWidth, areaHeight);
    }
    for (const bubble of bubbles) {
      clampPinnedBubble(bubble);
    }
  }
  let resizeObserver = null;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
  } else {
    window.addEventListener("resize", handleResize);
  }

  // Collision: dragged/escaping bubbles let other bubbles escape too.
  function onCollisionStart(event) {
    // Optional collision hook (used by scripted effects like shatter-on-hit).
    if (typeof onCollision === "function") {
      for (const pair of event.pairs) {
        onCollision(pair, { bubbles, world, engine, container });
      }
    }
    for (const pair of event.pairs) {
      const a = pair.bodyA.plugin && pair.bodyA.plugin.bubble;
      const b = pair.bodyB.plugin && pair.bodyB.plugin.bubble;
      if (!a || !b) continue;
      const aEscaping = isDraggedBubble(a) || (a.body.collisionFilter.mask & CAT_SIDE_WALL) === 0;
      const bEscaping = isDraggedBubble(b) || (b.body.collisionFilter.mask & CAT_SIDE_WALL) === 0;
      if (aEscaping) allowBubbleToEscape(b);
      if (bEscaping) allowBubbleToEscape(a);
    }
  }
  Events.on(engine, "collisionStart", onCollisionStart);

  function applyVariant(el, textEl, variant) {
    // The bubble graphic itself is supplied by the per-sender CSS class
    // (same 9-sliced pixel art as the chat bubbles).
    el.classList.toggle("is-plain", !variant.src);
    if (!textEl.isConnected) el.appendChild(textEl);
    // Size the bubble like a chat bubble: CSS hugs the text between the
    // min/max width and grows the height if the text wraps. Measure that
    // natural box, then lock it so the DOM and physics body match.
    el.style.width = "";
    el.style.height = "";
    const rect = el.getBoundingClientRect();
    const width = Math.ceil(rect.width);
    const height = Math.ceil(rect.height);
    el.style.width = width + "px";
    el.style.height = height + "px";
    return { width, height };
  }

  function spawnMessage({ spread = spawnSpread, special = null } = {}) {
    if (!running) return null;
    if (bubbles.length >= maxBubbles) {
      // Remove the oldest non-special bubble so pinned/special bubbles (e.g. the
      // Becky message) are never lost to the cap.
      const oldest = bubbles.find((b) => !isPinnedBubble(b)) || bubbles[0];
      if (oldest) removeBubble(oldest, { countAsCleared: false });
    }

    const text = special && special.text ? special.text : randomFrom(messages);

    const senderKey = special && special.senderId === "becky" ? "becky"
      : special && special.senderId === "user" ? "user"
      : "man";

    const el = document.createElement("div");
    el.className = `message-bubble message-bubble--${senderKey}`;
    if (special) el.classList.add("is-special");

    const textEl = document.createElement("span");
    textEl.className = "bubble-text";
    textEl.textContent = text;

    // Optional color tint for special bubbles.
    if (special && special.color) {
      el.style.setProperty("--bubble-tint", special.color);
      el.classList.add("has-tint");
    }

    container.appendChild(el);

    // Use the sender-specific bubble graphic when available (e.g. Becky's pink bubble).
    const defaultVariants = (bubbleVariants && bubbleVariants.length) ? bubbleVariants : [];
    const senderId = special && special.senderId ? special.senderId : null;
    const senderVariants =
      (special && Array.isArray(special.variants) && special.variants.length && special.variants) ||
      (senderId && assets.chatBubbles && Array.isArray(assets.chatBubbles[senderId]) && assets.chatBubbles[senderId]) ||
      null;
    const variants = senderVariants || (defaultVariants.length ? defaultVariants : [pickVariant()]);
    const { width, height } = applyVariant(el, textEl, variants[0]);

    const liveWidth = container.clientWidth || areaWidth;
    const liveHeight = container.clientHeight || areaHeight;
    const pinned = !!(special && special.canEscape === false);
    let angle = (Math.random() - 0.5) * (pinned ? 0.35 : 0.7);
    let x;
    let y;
    if (pinned) {
      // Pinned specials spawn fully inside the visible area so they can never
      // start out hidden above/beside the screen.
      let ext = rotatedExtents(width, height, angle);
      if (ext.hx * 2 > liveWidth || ext.hy * 2 > liveHeight) {
        angle = 0;
        ext = rotatedExtents(width, height, angle);
      }
      const fitsX = ext.hx * 2 <= liveWidth;
      const fitsY = ext.hy * 2 <= liveHeight;
      if (fitsX && fitsY) {
        x = ext.hx + Math.random() * Math.max(0, liveWidth - ext.hx * 2);
        const band = Math.min(80, Math.max(0, liveHeight - ext.hy * 2) * 0.2);
        y = ext.hy + Math.random() * band;
      } else {
        x = liveWidth / 2;
        y = liveHeight / 2;
      }
    } else {
      x = spawnXForWidth(width, liveWidth);
      y = -height - 30 - Math.random() * spread;
    }

    const body = Bodies.rectangle(x, y, width, height, {
      label: "message",
      restitution: 0.2,
      friction: 0.8,
      frictionAir: 0.02,
      collisionFilter: { category: CAT_BUBBLE, mask: CAT_BUBBLE | CAT_SIDE_WALL | CAT_FLOOR },
    });

    Body.setAngle(body, angle);
    Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.1);
    World.add(world, body);

    const bubble = {
      id: `bubble-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      body,
      el,
      width,
      height,
      renderedSleeping: false,
      text,
      senderId: special && special.senderId ? special.senderId : "man",
      special: special || null,
    };
    body.plugin.bubble = bubble;
    bubbles.push(bubble);
    if (pinned) clampPinnedBubble(bubble);

    el.addEventListener("pointerdown", (event) => startDrag(event, bubble));
    return bubble;
  }

  function render() {
    for (const bubble of bubbles) {
      const isDragged = bubble.body.isStatic && bubble.el.classList.contains("is-dragging");
      const sleeping = bubble.body.isSleeping;
      if (!isDragged && sleeping && bubble.renderedSleeping) continue;
      const { x, y } = bubble.body.position;
      const angle = bubble.body.angle;
      bubble.el.style.transform =
        `translate3d(${x - bubble.width / 2}px, ${y - bubble.height / 2}px, 0) rotate(${angle}rad)`;
      bubble.el.style.visibility = "visible";
      bubble.renderedSleeping = isDragged ? false : sleeping;
    }
  }

  function tick(now) {
    if (!running) return;
    const delta = now - lastTime;
    lastTime = now;
    if (!paused) {
      Engine.update(engine, Math.min(delta, FRAME_DURATION * 2));
      for (const bubble of bubbles) {
        clampPinnedBubble(bubble);
      }
      cleanupOffscreenBubbles();
      render();
      if (typeof onTick === "function") onTick();
    }
    rafId = requestAnimationFrame(tick);
  }

  function setPaused(value) {
    const next = Boolean(value);
    if (paused === next) return;
    paused = next;
    // Reset the clock so resuming does not apply the paused time as one huge step.
    lastTime = performance.now();
  }

  function isPaused() {
    return paused;
  }

  function maybeFireFull() {
    if (fullFired) return;
    if (spawnCount > 0 && spawnedCount >= spawnCount) {
      fullFired = true;
      if (typeof onFull === "function") onFull({ spawnedCount, clearedCount });
    }
  }

  function spawnOne({ spread = spawnSpread } = {}) {
    spawnedCount += 1;
    const special = specialsByIndex.get(spawnedCount) || null;
    spawnMessage({ spread, special });
    maybeFireFull();
  }

  function spawnFlood(count) {
    if (!running) return;
    const total = Math.max(0, count);
    let localSpawned = 0;
    floodTimer = setInterval(() => {
      if (!running) {
        clearInterval(floodTimer);
        floodTimer = null;
        return;
      }
      if (paused) return;
      for (let i = 0; i < spawnBatchSize && localSpawned < total; i += 1) {
        spawnOne({ spread: floodSpawnSpread });
        localSpawned += 1;
      }
      if (localSpawned >= total) {
        clearInterval(floodTimer);
        floodTimer = null;
      }
    }, spawnIntervalMs);
  }

  function stop() {
    if (!running) return;
    running = false;
    activeFloods.delete(handle);
    if (floodTimer) {
      clearInterval(floodTimer);
      floodTimer = null;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    Events.off(engine, "collisionStart", onCollisionStart);
    container.removeEventListener("pointermove", onPointerMove);
    container.removeEventListener("pointerup", onPointerUp);
    container.removeEventListener("pointercancel", onPointerCancel);
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    } else {
      window.removeEventListener("resize", handleResize);
    }

    // Remove all bubbles and their DOM.
    for (const bubble of [...bubbles]) {
      removeBubble(bubble, { countAsCleared: false });
    }
    activeDrags.clear();
    World.clear(world, false);
    Engine.clear(engine);
  }

  function clearAll() {
    for (const bubble of [...bubbles]) {
      removeBubble(bubble, { countAsCleared: false });
    }
  }

  function getClearedCount() {
    return clearedCount;
  }

  function getBubbleCount() {
    return bubbles.length;
  }

  function isRunning() {
    return running;
  }

  // Start the loop.
  rafId = requestAnimationFrame(tick);

  // Optionally auto-spawn a fixed flood.
  if (spawnCount > 0) {
    spawnFlood(spawnCount);
  }

  handle = {
    // Main API
    startFlood: null, // not used on the handle; see exported startFlood()
    stopFlood: stop,
    stop,
    clearAll,
    getClearedCount,
    getBubbleCount,
    isRunning,
    setPaused,
    isPaused,
    // Exposed for manual control (prototype buttons / scripted events).
    spawnMessage,
    spawnFlood,
    // Low-level access for scripted effects (e.g. shatter pieces in same world).
    world,
    engine,
    container,
  };
  activeFloods.add(handle);
  return handle;
}
