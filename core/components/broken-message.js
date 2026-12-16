// The broken "becky-date" message shown in the chat. 3 fixed-size puzzle slots
// in the original bubble's box: found fragments show their clipped piece of the
// bubble + text, while the rest sits inside a dashed choice-style outline.
// Updates live when the central fragment state changes.

import { assets } from "../../data/assets.js";
import { shatterCutscene } from "../../data/shatter-cutscene.js";
import { getSceneState } from "../scene-manager.js";
import { getCrackSegments } from "../shatter-geometry.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createCracksOverlay() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "broken-message-cracks");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  for (const segment of getCrackSegments(shatterCutscene.pieces)) {
    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", String(segment.a.x));
    line.setAttribute("y1", String(segment.a.y));
    line.setAttribute("x2", String(segment.b.x));
    line.setAttribute("y2", String(segment.b.y));
    svg.append(line);
  }
  return svg;
}

function createDashedOutline() {
  const outline = document.createElement("div");
  outline.className = "broken-message-outline";
  outline.setAttribute("aria-hidden", "true");
  outline.style.borderImageSource = `url("${assets.chatBubbleOutlines.becky}")`;
  return outline;
}

export function createBrokenMessage(bubbleElement) {
  const rect = bubbleElement.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  const fullText = bubbleElement.textContent || "";

  const root = document.createElement("div");
  root.className = "broken-message";
  root.style.width = `${width}px`;
  root.style.height = `${height}px`;
  root.setAttribute("role", "img");

  root.append(createDashedOutline());

  const piecesLayer = document.createElement("div");
  piecesLayer.className = "broken-message-pieces";
  root.append(piecesLayer);

  const slots = new Map();

  for (const piece of shatterCutscene.pieces) {
    const slot = document.createElement("div");
    slot.className = "broken-message-piece";
    slot.dataset.fragmentId = piece.id;
    slot.style.clipPath = piece.clipPath;
    slot.style.webkitClipPath = piece.clipPath;

    // The full bubble, clipped by the slot. Each found piece therefore shows
    // only its own part of the original bubble and text.
    const clone = bubbleElement.cloneNode(true);
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    clone.classList.add("broken-message-piece-clone");
    clone.setAttribute("aria-hidden", "true");
    clone.style.position = "absolute";
    clone.style.zIndex = "auto";
    clone.style.left = "0px";
    clone.style.top = "0px";
    clone.style.width = `${width}px`;
    clone.style.height = `${height}px`;
    clone.style.margin = "0";
    slot.append(clone);
    piecesLayer.append(slot);
    slots.set(piece.id, slot);
  }

  // Mask the cracks with the actual bubble silhouette (9-sliced like the
  // bubble itself), so they never stick out past the bubble/tail.
  const cracksMask = document.createElement("div");
  cracksMask.className = "broken-message-cracks-mask";
  const maskUrl = new URL(assets.chatBubbles.becky[0].src, document.baseURI).href;
  cracksMask.style.setProperty(
    "-webkit-mask-box-image-source",
    `url("${maskUrl}")`
  );
  cracksMask.append(createCracksOverlay());
  root.append(cracksMask);

  function update(fragments) {
    const list = Array.isArray(fragments)
      ? fragments
      : (getSceneState().fragments || []);
    const found = new Set(
      list.filter((slot) => slot && slot.found === true).map((slot) => slot.id)
    );

    let count = 0;
    for (const [id, slot] of slots) {
      const isFound = found.has(id);
      if (isFound) count += 1;
      slot.classList.toggle("is-found", isFound);
      slot.classList.toggle("is-missing", !isFound);
    }

    root.dataset.foundCount = String(count);
    root.setAttribute(
      "aria-label",
      count >= 3
        ? `Message restored: ${fullText}`
        : `Shattered message: ${count} of 3 fragments found`
    );
  }

  function onFragmentsChanged(event) {
    update(event && event.detail ? event.detail : getSceneState().fragments);
  }

  update(getSceneState().fragments);
  window.addEventListener("lovelettuh:fragments-changed", onFragmentsChanged);

  return {
    element: root,
    update,
    destroy() {
      window.removeEventListener("lovelettuh:fragments-changed", onFragmentsChanged);
    },
  };
}
