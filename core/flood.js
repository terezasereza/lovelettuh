import { assets } from "../data/assets.js";
import { placeholderMessages } from "../data/messages.js";

const { Engine, Bodies, Body, World, Sleeping, Events } = window.Matter;

const CAT_BUBBLE = 0x0001;
const CAT_SIDE_WALL = 0x0002;
const CAT_FLOOR = 0x0004;
const FRAME_DURATION = 1000 / 60;

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function pickVariant(text, variants) {
  if (!variants || variants.length === 0) {
    // Fallback: plain sized bubble when no graphic variants are configured.
    const w = Math.min(320, Math.max(160, text.length * 10 + 40));
    return { name: "fallback", src: "", imgWidth: w, imgHeight: 80, maxChars: Infinity, displayWidth: w, displayHeight: 80 };
  }
  for (const variant of variants) {
    if (text.length <= variant.maxChars) return variant;
  }
  return variants[variants.length - 1];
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
  const areaWidth = container.clientWidth;
  const areaHeight = container.clientHeight;

  // --- walls ---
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

  // --- state ---
  const bubbles = [];
  const activeDrags = new Map(); // pointerId -> { bubble, offset, history }
  let clearedCount = 0;
  let spawnedCount = 0;
  let floodTimer = null;
  let rafId = null;
  let lastTime = performance.now();
  let running = true;
  let fullFired = false;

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

  function allowBubbleToEscape(bubble) {
    if (bubble.special && bubble.special.canEscape === false) return;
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
      if (bubble.special && bubble.special.canEscape === false) continue;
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
    if (!(bubble.special && bubble.special.canEscape === false)) {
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
    const nextX = pos.x - drag.offset.x;
    const nextY = pos.y - drag.offset.y;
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

    if (bubble.special && bubble.special.canEscape === false) {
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

  function applyVariant(el, img, textEl, variant) {
    const width = variant.displayWidth;
    const height = variant.displayHeight || Math.round(width * (variant.imgHeight / variant.imgWidth));
    el.style.width = width + "px";
    el.style.height = height + "px";
    if (variant.src) {
      img.src = variant.src;
      if (!img.isConnected) el.insertBefore(img, el.firstChild);
      el.classList.remove("is-plain");
    } else {
      if (img.isConnected) img.remove();
      el.classList.add("is-plain");
    }
    if (!textEl.isConnected) el.appendChild(textEl);
    return { width, height };
  }

  function spawnMessage({ spread = spawnSpread, special = null } = {}) {
    if (!running) return null;
    if (bubbles.length >= maxBubbles) {
      // Remove the oldest non-special bubble so pinned/special bubbles (e.g. the
      // Becky message) are never lost to the cap.
      const oldest = bubbles.find((b) => !(b.special && b.special.canEscape === false)) || bubbles[0];
      if (oldest) removeBubble(oldest, { countAsCleared: false });
    }

    const text = special && special.text ? special.text : randomFrom(messages);

    const el = document.createElement("div");
    el.className = "message-bubble";
    if (special) el.classList.add("is-special");

    const img = document.createElement("img");
    img.className = "bubble-img";
    img.alt = "";
    img.draggable = false;

    const textEl = document.createElement("span");
    textEl.className = "bubble-text";
    textEl.textContent = text;

    // Optional color tint for special bubbles.
    if (special && special.color) {
      el.style.setProperty("--bubble-tint", special.color);
      el.classList.add("has-tint");
    }

    container.appendChild(el);

    // Pick the smallest variant that fits the text (upgrade only on overflow).
    // Use special/sender-specific bubble graphics when available (e.g. Becky's pink bubble).
    const defaultVariants = (bubbleVariants && bubbleVariants.length) ? bubbleVariants : [];
    const senderId = special && special.senderId ? special.senderId : null;
    const senderVariants =
      (special && Array.isArray(special.variants) && special.variants.length && special.variants) ||
      (senderId && assets.chatBubbles && Array.isArray(assets.chatBubbles[senderId]) && assets.chatBubbles[senderId]) ||
      null;
    const variants = senderVariants || (defaultVariants.length ? defaultVariants : [pickVariant(text, [])]);
    let chosen = variants[0];
    let chosenSize = applyVariant(el, img, textEl, chosen);
    for (let i = 0; i < variants.length; i += 1) {
      chosen = variants[i];
      chosenSize = applyVariant(el, img, textEl, chosen);
      // A small tolerance avoids flip-flopping from subpixel rounding.
      const overflows =
        textEl.scrollHeight > textEl.clientHeight + 2 ||
        textEl.scrollWidth > textEl.clientWidth + 2;
      if (!overflows) break;
    }

    const width = chosenSize.width;
    const height = chosenSize.height;

    const liveWidth = container.clientWidth || areaWidth;
    const x = spawnXForWidth(width, liveWidth);
    const y = -height - 30 - Math.random() * spread;

    const body = Bodies.rectangle(x, y, width, height, {
      label: "message",
      restitution: 0.2,
      friction: 0.8,
      frictionAir: 0.02,
      collisionFilter: { category: CAT_BUBBLE, mask: CAT_BUBBLE | CAT_SIDE_WALL | CAT_FLOOR },
    });

    Body.setAngle(body, (Math.random() - 0.5) * 0.7);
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
    Engine.update(engine, Math.min(delta, FRAME_DURATION * 2));
    cleanupOffscreenBubbles();
    render();
    if (typeof onTick === "function") onTick();
    rafId = requestAnimationFrame(tick);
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

  return {
    // Main API
    startFlood: null, // not used on the handle; see exported startFlood()
    stopFlood: stop,
    stop,
    clearAll,
    getClearedCount,
    getBubbleCount,
    isRunning,
    // Exposed for manual control (prototype buttons / scripted events).
    spawnMessage,
    spawnFlood,
    // Low-level access for scripted effects (e.g. shatter pieces in same world).
    world,
    engine,
    container,
  };
}
