// Step 2: message bubbles (physics prototype)
// Goal: spawn styled message bubbles of varying size/text that fall and pile up.
// This file is intentionally small and separate from the main app.

import { placeholderMessages } from "../data/messages.js";
import { startFlood } from "./flood.js";

const playArea = document.getElementById("play-area");
const spawnButton = document.getElementById("spawn-button");
const floodButton = document.getElementById("flood-button");
const clearedCountEl = document.getElementById("cleared-count");

function updateClearedCount(count) {
  clearedCountEl.textContent = String(count);
}

// Flood count: lighter on phones/tablets with touch (weaker devices).
const isCoarsePointer =
  window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
const floodCount = isCoarsePointer ? 60 : 80;
floodButton.textContent = `Flood (${floodCount})`;

const flood = startFlood(playArea, {
  messages: placeholderMessages,
  maxBubbles: 100,
  onBubbleCleared({ clearedCount }) {
    updateClearedCount(clearedCount);
  },
});

// Drop a few messages to start so the screen isn't empty.
for (let i = 0; i < 3; i += 1) {
  flood.spawnMessage();
}

spawnButton.addEventListener("click", () => flood.spawnMessage());
floodButton.addEventListener("click", () => flood.spawnFlood(floodCount));

updateClearedCount(0);
