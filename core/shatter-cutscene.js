// Scripted shatter cutscene (see PLAN-shatter-cutscene.md).
// Stage 3: hit-stop freeze, optional single flash, blackout, then a held-breath
// pause with crack lines and a tiny tremble. Later stages add the shatter and
// the text screen.

import { shatterCutscene } from "../data/shatter-cutscene.js";
import { setFloodPhysicsPaused } from "./flood.js";

const SVG_NS = "http://www.w3.org/2000/svg";

let activeCutscene = null;

function polygonPoints(clipPath) {
  return [...clipPath.matchAll(/(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
  }));
}

// The cracks are exactly the edges shared by two cut pieces, so they mark
// where the message will break without duplicating coordinates in the data.
function buildCrackSegments(pieces) {
  const edges = new Map();
  for (const piece of pieces) {
    const points = polygonPoints(piece.clipPath);
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const aKey = `${a.x},${a.y}`;
      const bKey = `${b.x},${b.y}`;
      const key = aKey < bKey ? `${aKey}|${bKey}` : `${bKey}|${aKey}`;
      if (edges.has(key)) {
        edges.get(key).shared = true;
      } else {
        edges.set(key, { a, b, shared: false });
      }
    }
  }
  return [...edges.values()].filter((edge) => edge.shared);
}

const crackSegments = buildCrackSegments(shatterCutscene.pieces);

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

export function playShatterCutscene(messageElement) {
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
  const rect = messageElement.getBoundingClientRect();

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

  // Clone exactly the message bubble (same classes, same text) and pin it to
  // the original's measured box so it cannot move or resize when the page
  // behind it turns black.
  const clone = messageElement.cloneNode(true);
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  clone.classList.add("shatter-cutscene-clone");
  clone.style.left = "0px";
  clone.style.top = "0px";
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;

  const cracks = createCrackSvg();
  cracks.style.transitionDuration = `${timing.crackRevealMs}ms`;

  messageBox.append(clone, cracks);
  stage.append(messageBox);
  overlay.append(black, flash, stage);
  document.body.append(overlay);

  let cancelled = false;
  const timers = new Set();
  let floodPaused = false;

  // Chat input is frozen while the cutscene owns the screen.
  const chatView = getActiveChatView();
  const shouldRestoreInput = Boolean(
    chatView &&
      typeof chatView.setInputEnabled === "function" &&
      chatView.element &&
      !chatView.element.classList.contains("is-input-disabled")
  );
  if (shouldRestoreInput) chatView.setInputEnabled(false);

  function schedule(ms, callback) {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!cancelled) callback();
    }, ms);
    timers.add(id);
    return id;
  }

  function releaseFlood() {
    if (!floodPaused) return;
    floodPaused = false;
    setFloodPhysicsPaused(false);
  }

  function restoreInput() {
    if (shouldRestoreInput && chatView && typeof chatView.setInputEnabled === "function") {
      chatView.setInputEnabled(true);
    }
  }

  function cancel() {
    if (cancelled) return;
    cancelled = true;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    releaseFlood();
    restoreInput();
    overlay.remove();
    if (activeCutscene === controller) activeCutscene = null;
  }

  const controller = {
    element: overlay,
    clone,
    cracks,
    cancel,
    // Alias for the temporary test console command.
    restore: cancel,
  };
  activeCutscene = controller;

  // --- Timeline (Stage 3) ------------------------------------------------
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

      // Stage 3 stops here: the cracked message stays on black until the
      // console restores it. Stage 4 continues from this point.
      schedule(timing.pauseMs, () => {
        if (activeCutscene === controller) {
          controller.pauseEnded = true;
        }
      });
    });
  });

  return controller;
}

export function cancelShatterCutscene() {
  if (activeCutscene) activeCutscene.cancel();
}
