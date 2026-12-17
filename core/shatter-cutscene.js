// Scripted shatter cutscene (see PLAN-shatter-cutscene.md).
// Hit-stop freeze, optional single flash, blackout, held-breath pause with
// cracks + tremble, 3 shattering pieces flying out, then white text on black
// with typewriter reveal, tap-to-complete, Continue, and return to the chat.

import { shatterCutscene } from "../data/shatter-cutscene.js";
import { setFloodPhysicsPaused } from "./flood.js";
import { updateSceneState } from "./scene-manager.js";
import { getCrackSegments } from "./shatter-geometry.js";

const SVG_NS = "http://www.w3.org/2000/svg";

let activeCutscene = null;

const crackSegments = getCrackSegments(shatterCutscene.pieces);

function createCrackSvg() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "shatter-cutscene-cracks");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  for (const segment of crackSegments) {
    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", String(segment.a.x));
    line.setAttribute("y1", String(segment.a.y));
    line.setAttribute("x2", String(segment.b.x));
    line.setAttribute("y2", String(segment.b.y));
    svg.append(line);
  }
  return svg;
}

function getActiveChatView() {
  const context = window.lovelettuh && window.lovelettuh.chatContext;
  return context && typeof context.getActiveChatView === "function"
    ? context.getActiveChatView()
    : null;
}

function disableChatInput() {
  const chatView = getActiveChatView();
  const shouldRestore = Boolean(
    chatView &&
      typeof chatView.setInputEnabled === "function" &&
      chatView.element &&
      !chatView.element.classList.contains("is-input-disabled")
  );
  if (shouldRestore) chatView.setInputEnabled(false);
  return { chatView, shouldRestore };
}

function restoreChatInput(handle) {
  const { chatView, shouldRestore } = handle || {};
  if (shouldRestore && chatView && typeof chatView.setInputEnabled === "function") {
    chatView.setInputEnabled(true);
  }
}

// Sound hook: called once, the moment the message breaks. Wiring up the real
// sound effect later only needs to fill in this function.
function playShatterSound() {}

function createBubbleClone(messageElement, rect) {
  const clone = messageElement.cloneNode(true);
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  clone.classList.add("shatter-cutscene-clone");
  clone.style.position = "absolute";
  clone.style.zIndex = "auto";
  clone.style.left = "0px";
  clone.style.top = "0px";
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.margin = "0";
  return clone;
}

// Distance (px) along the piece's direction until its rotated box is fully
// outside the viewport, multiplied by the tunable `distance` from the data.
function flightDistance(rect, piece) {
  const length = Math.hypot(piece.direction.x, piece.direction.y) || 1;
  const ux = piece.direction.x / length;
  const uy = piece.direction.y / length;
  const radians = (piece.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const halfW = (rect.width * cos + rect.height * sin) / 2;
  const halfH = (rect.width * sin + rect.height * cos) / 2;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const exits = [];
  if (ux > 0.0001) exits.push((vw - cx + halfW) / ux);
  if (ux < -0.0001) exits.push((cx + halfW) / -ux);
  if (uy > 0.0001) exits.push((vh - cy + halfH) / uy);
  if (uy < -0.0001) exits.push((cy + halfH) / -uy);
  const justOutside = exits.length ? Math.min(...exits) : 0;
  return Math.max(0, justOutside) * piece.distance;
}

function createTextScreen() {
  const layer = document.createElement("div");
  layer.className = "shatter-cutscene-text-layer";
  layer.hidden = true;

  const text = document.createElement("p");
  text.className = "shatter-cutscene-text";

  // The invisible full text reserves the final layout height from the start,
  // so the screen never jumps while the visible copy is being typed out.
  const ghost = document.createElement("span");
  ghost.className = "shatter-cutscene-text-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = shatterCutscene.text;

  const typed = document.createElement("span");
  typed.className = "shatter-cutscene-text-typed";
  typed.textContent = "";

  text.append(ghost, typed);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "shatter-cutscene-continue is-pending";
  button.textContent = shatterCutscene.continueLabel || "Continue";
  button.disabled = true;

  layer.append(text, button);
  return { layer, text, typed, button };
}

export function playShatterCutscene(messageElement, options = {}) {
  if (!messageElement) {
    throw new Error("playShatterCutscene: message element is required");
  }

  // Only one cutscene can run at a time.
  if (activeCutscene) activeCutscene.cancel();

  const { timing } = shatterCutscene;
  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const showFlash = Boolean(shatterCutscene.flashEnabled) && !reduceMotion;
  let rect = messageElement.getBoundingClientRect();
  const chars = Array.from(shatterCutscene.text);

  const overlay = document.createElement("div");
  overlay.className = "shatter-cutscene";
  overlay.setAttribute("aria-hidden", "true");

  const black = document.createElement("div");
  black.className = "shatter-cutscene-black";
  black.style.transitionDuration = `${timing.blackoutMs}ms`;

  const flash = document.createElement("div");
  flash.className = "shatter-cutscene-flash";

  const stage = document.createElement("div");
  stage.className = "shatter-cutscene-stage";

  // Holds everything that belongs to the message itself, pinned to the
  // original element's measured box.
  const messageBox = document.createElement("div");
  messageBox.className = "shatter-cutscene-message";
  messageBox.style.left = `${rect.left}px`;
  messageBox.style.top = `${rect.top}px`;
  messageBox.style.width = `${rect.width}px`;
  messageBox.style.height = `${rect.height}px`;
  messageBox.style.setProperty("--tremble-amp", `${shatterCutscene.trembleAmplitudePx}px`);
  messageBox.style.setProperty("--tremble-ms", `${timing.trembleMs}ms`);
  stage.style.setProperty("--shake-amp", `${shatterCutscene.shakeAmplitudePx}px`);
  stage.style.setProperty("--shake-ms", `${timing.shakeMs}ms`);

  // Clone exactly the message bubble (same classes, same text) and pin it to
  // the original's measured box so it cannot move or resize when the page
  // behind it turns black.
  const clone = createBubbleClone(messageElement, rect);

  const cracks = createCrackSvg();
  cracks.style.transitionDuration = `${timing.crackRevealMs}ms`;

  const {
    layer: textLayer,
    typed: typedText,
    button: continueButton,
  } = createTextScreen();

  messageBox.append(clone, cracks);
  stage.append(messageBox);
  overlay.append(black, flash, stage, textLayer);
  document.body.append(overlay);

  let cancelled = false;
  const timers = new Set();
  let floodPaused = false;
  let textPhase = false;
  let textComplete = false;
  let continueShown = false;
  let finishing = false;
  let typedCount = 0;
  let typingTimerId = null;
  let shatterStartedAt = 0;
  const inputHandle = disableChatInput();

  function schedule(ms, callback) {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!cancelled) callback();
    }, ms);
    timers.add(id);
    return id;
  }

  function clearTimers() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    typingTimerId = null;
  }

  function releaseFlood() {
    if (!floodPaused) return;
    floodPaused = false;
    setFloodPhysicsPaused(false);
  }

  // Keep the cutscene intact if the phone rotates mid-way: re-measure the
  // original message, keep the clone/pieces on-screen, and retarget flights.
  function updateMessageBoxRect() {
    if (cancelled || finishing || textPhase) return;
    const next = messageElement.getBoundingClientRect();
    if (!(next.width > 0 && next.height > 0)) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = Math.min(12, vw / 12, vh / 12);
    const width = Math.min(next.width, Math.max(1, vw - margin * 2));
    const height = Math.min(next.height, Math.max(1, vh - margin * 2));
    const left = Math.max(margin, Math.min(next.left, vw - margin - width));
    const top = Math.max(margin, Math.min(next.top, vh - margin - height));
    rect = { left, top, width, height };

    messageBox.style.left = `${left}px`;
    messageBox.style.top = `${top}px`;
    messageBox.style.width = `${width}px`;
    messageBox.style.height = `${height}px`;
    clone.style.width = `${width}px`;
    clone.style.height = `${height}px`;

    if (controller.pieces.length) {
      const elapsed = performance.now() - shatterStartedAt;
      for (const piece of controller.pieces) {
        const { direction, rotation, durationMs } = piece.data;
        const length = Math.hypot(direction.x, direction.y) || 1;
        const distance = flightDistance(rect, piece.data);
        const dx = (direction.x / length) * distance;
        const dy = (direction.y / length) * distance;
        const remaining = Math.max(60, durationMs - elapsed);
        piece.el.style.width = `${width}px`;
        piece.el.style.height = `${height}px`;
        piece.el.style.transition =
          `transform ${remaining}ms cubic-bezier(0.45, 0, 0.55, 1)`;
        piece.el.style.transform = `translate(${dx}px, ${dy}px) rotate(${rotation}deg)`;
      }
    }
  }

  function handleViewportChange() {
    updateMessageBoxRect();
  }
  window.addEventListener("resize", handleViewportChange);
  window.addEventListener("orientationchange", handleViewportChange);

  function removeViewportListeners() {
    window.removeEventListener("resize", handleViewportChange);
    window.removeEventListener("orientationchange", handleViewportChange);
  }

  function cancel() {
    if (cancelled) return;
    cancelled = true;
    removeViewportListeners();
    clearTimers();
    releaseFlood();
    restoreChatInput(inputHandle);
    overlay.remove();
    if (activeCutscene === controller) activeCutscene = null;
  }

  const controller = {
    element: overlay,
    clone,
    cracks,
    pieces: [],
    shattered: false,
    shatterDone: false,
    textLayer,
    continueButton,
    textPhase: false,
    textComplete: false,
    finishing: false,
    finished: false,
    cancel,
    // Alias for the temporary test console command.
    restore: cancel,
  };
  activeCutscene = controller;

  function finishAndCleanup() {
    if (cancelled) return;
    cancelled = true;
    removeViewportListeners();
    clearTimers();
    releaseFlood();
    restoreChatInput(inputHandle);
    overlay.remove();
    if (activeCutscene === controller) activeCutscene = null;
    controller.finished = true;
    if (typeof options.onFinished === "function") options.onFinished(controller);
  }

  function stopTypingTimer() {
    if (typingTimerId === null) return;
    const id = typingTimerId;
    typingTimerId = null;
    timers.delete(id);
    clearTimeout(id);
  }

  function showContinueButton() {
    if (cancelled || finishing || continueShown) return;
    continueShown = true;
    continueButton.classList.remove("is-pending");
    continueButton.disabled = false;
  }

  function finishTyping() {
    if (textComplete || cancelled) return;
    stopTypingTimer();
    typedText.textContent = shatterCutscene.text;
    typedCount = chars.length;
    textComplete = true;
    controller.textComplete = true;
    schedule(timing.continueDelayMs, showContinueButton);
  }

  function typeNextChar() {
    if (cancelled || textComplete) return;
    typingTimerId = null;
    typedCount += 1;
    typedText.textContent = chars.slice(0, typedCount).join("");
    if (typedCount >= chars.length) {
      finishTyping();
    } else {
      typingTimerId = schedule(timing.typewriterCharMs, typeNextChar);
    }
  }

  function startTextScreen() {
    if (cancelled) return;
    textPhase = true;
    controller.textPhase = true;
    overlay.removeAttribute("aria-hidden");
    // Save at the moment the text appears: a reload from here resumes at this
    // text screen; Continue marks the cutscene as finished.
    updateSceneState({ shattered: true, shatterCutsceneDone: false });
    textLayer.hidden = false;
    typeNextChar();
  }

  function onOverlayClick(event) {
    if (cancelled || finishing || !textPhase) return;
    if (continueButton.contains(event.target)) return;
    // Tapping anywhere while the text is still typing completes it instantly.
    if (!textComplete) finishTyping();
  }

  function onContinueClick(event) {
    event.stopPropagation();
    if (cancelled || finishing) return;
    finishing = true;
    controller.finishing = true;
    continueButton.disabled = true;

    // Let the caller clear anything that must not be revealed (e.g. the flood)
    // while the overlay is still fully opaque, before the fade starts.
    if (typeof options.onBeforeReturn === "function") options.onBeforeReturn(controller);

    updateSceneState({ shatterCutsceneDone: true });

    // Fade the whole black + text screen away to reveal the chat underneath.
    overlay.style.transition = `opacity ${timing.returnMs}ms ease`;
    overlay.getBoundingClientRect();
    overlay.classList.add("is-leaving");
    schedule(timing.returnMs, finishAndCleanup);
  }

  overlay.addEventListener("click", onOverlayClick);
  continueButton.addEventListener("click", onContinueClick);

  function shatterMessage() {
    if (cancelled || controller.shattered) return;
    controller.shattered = true;

    // Swap the whole clone + crack overlay for the 3 clipped pieces in the same
    // task, so there is no frame where the message is missing.
    clone.remove();
    cracks.remove();

    const pieceEls = shatterCutscene.pieces.map((piece) => {
      const el = createBubbleClone(messageElement, rect);
      el.classList.add("shatter-cutscene-piece");
      el.dataset.fragmentId = piece.id;
      el.style.clipPath = piece.clipPath;
      el.style.webkitClipPath = piece.clipPath;
      el.style.transformOrigin = "center center";
      el.style.willChange = "transform";
      messageBox.append(el);
      return { data: piece, el };
    });
    controller.pieces = pieceEls;

    playShatterSound();

    if (!reduceMotion) {
      stage.classList.add("is-shaking");
      schedule(timing.shakeMs, () => stage.classList.remove("is-shaking"));
    }

    // Give the browser the starting frame, then start each piece's flight.
    void messageBox.offsetWidth;
    shatterStartedAt = performance.now();
    let maxDuration = 0;
    for (const piece of pieceEls) {
      const { direction, rotation, durationMs } = piece.data;
      const length = Math.hypot(direction.x, direction.y) || 1;
      const distance = flightDistance(rect, piece.data);
      const dx = (direction.x / length) * distance;
      const dy = (direction.y / length) * distance;
      piece.el.style.transition =
        `transform ${durationMs}ms cubic-bezier(0.45, 0, 0.55, 1)`;
      piece.el.style.transform = `translate(${dx}px, ${dy}px) rotate(${rotation}deg)`;
      maxDuration = Math.max(maxDuration, durationMs);
    }

    // Once every piece has left the screen, remove them (and the empty message
    // box) completely, wait out the empty black beat, then show the text.
    schedule(maxDuration + 40, () => {
      for (const piece of pieceEls) piece.el.remove();
      messageBox.remove();
      controller.pieces = [];
      controller.shatterDone = true;
      schedule(timing.emptyBeatMs, startTextScreen);
    });
  }

  // --- Timeline ----------------------------------------------------------
  // 1. Impact hit-stop: freeze the flood immediately for a held-breath beat.
  setFloodPhysicsPaused(true);
  floodPaused = true;

  // Make sure the overlay has been laid out at opacity 0 before transitions.
  overlay.getBoundingClientRect();

  // 2-3. After the hit-stop: optional single flash + fade everything to black.
  schedule(timing.hitStopMs, () => {
    releaseFlood();

    if (showFlash) {
      flash.classList.add("is-visible");
      schedule(timing.flashMs, () => flash.classList.remove("is-visible"));
    }

    // The black layer fades in under the flash, so the white flash cuts
    // straight into black instead of briefly revealing the old screen.
    black.classList.add("is-visible");

    // 4. Held-breath pause: cracks appear, message gives a tiny tremble.
    schedule(timing.blackoutMs, () => {
      cracks.classList.add("is-visible");

      if (!reduceMotion) {
        messageBox.classList.add("is-trembling");
        schedule(timing.trembleMs, () => messageBox.classList.remove("is-trembling"));
      }

      // 5. Shatter: the message breaks into 3 pieces and they fly out.
      schedule(timing.pauseMs, shatterMessage);
    });
  });

  return controller;
}

// Resume directly at the already-finished text screen (used after a reload).
export function resumeShatterTextScreen(options = {}) {
  if (activeCutscene) activeCutscene.cancel();

  const { timing } = shatterCutscene;
  const overlay = document.createElement("div");
  overlay.className = "shatter-cutscene shatter-cutscene--resume";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");

  const black = document.createElement("div");
  black.className = "shatter-cutscene-black is-visible";

  const {
    layer: textLayer,
    typed: typedText,
    button: continueButton,
  } = createTextScreen();
  typedText.textContent = shatterCutscene.text;
  textLayer.hidden = false;
  continueButton.classList.remove("is-pending");
  continueButton.disabled = false;

  overlay.append(black, textLayer);
  document.body.append(overlay);

  const timers = new Set();
  const inputHandle = disableChatInput();
  let cancelled = false;
  let finishing = false;

  function schedule(ms, callback) {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!cancelled) callback();
    }, ms);
    timers.add(id);
    return id;
  }

  function cancel() {
    if (cancelled) return;
    cancelled = true;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    restoreChatInput(inputHandle);
    overlay.remove();
    if (activeCutscene === controller) activeCutscene = null;
  }

  const controller = {
    element: overlay,
    textLayer,
    continueButton,
    textPhase: true,
    textComplete: true,
    finishing: false,
    finished: false,
    cancel,
    restore: cancel,
  };
  activeCutscene = controller;

  function finishAndCleanup() {
    if (cancelled) return;
    cancelled = true;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    restoreChatInput(inputHandle);
    overlay.remove();
    if (activeCutscene === controller) activeCutscene = null;
    controller.finished = true;
    if (typeof options.onFinished === "function") options.onFinished(controller);
  }

  continueButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (cancelled || finishing) return;
    finishing = true;
    controller.finishing = true;
    continueButton.disabled = true;
    if (typeof options.onBeforeReturn === "function") options.onBeforeReturn(controller);
    updateSceneState({ shatterCutsceneDone: true });

    overlay.style.transition = `opacity ${timing.returnMs}ms ease`;
    overlay.getBoundingClientRect();
    overlay.classList.add("is-leaving");
    schedule(timing.returnMs, finishAndCleanup);
  });

  return controller;
}

export function cancelShatterCutscene() {
  if (activeCutscene) activeCutscene.cancel();
}
