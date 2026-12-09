// Scripted events. A scene/chat can call runEvent("name") and the event is
// defined here in one place.
import { startFlood } from "../core/flood.js";
import { placeholderMessages } from "./messages.js";

let activeFlood = null;

function getFloodLayer() {
  return document.getElementById("flood-layer");
}

function stopActiveFlood() {
  if (activeFlood) {
    activeFlood.stopFlood();
    activeFlood = null;
  }
  const layer = getFloodLayer();
  if (layer) {
    layer.hidden = true;
    layer.replaceChildren();
  }
}

export function runEvent(name, context = {}) {
  const events = {
    flood1() {
      const sceneState = context.state;
      const updateState = context.updateState || (() => {});

      // If flood 1 already happened, don't start it again: go to Becky's chat.
      if (sceneState && sceneState.flood1Done) {
        stopActiveFlood();
        if (window.lovelettuh && typeof window.lovelettuh.openConversation === "function") {
          window.lovelettuh.openConversation("becky-chat");
        }
        return;
      }

      const layer = getFloodLayer();
      if (!layer) {
        console.warn("flood1: missing #flood-layer");
        return;
      }

      // Clean up any leftover flood (safety).
      stopActiveFlood();

      layer.hidden = false;
      layer.replaceChildren();

      const playArea = document.createElement("div");
      playArea.className = "flood-play-area";
      layer.append(playArea);

      const isCoarsePointer =
        window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      // Fills automatically over ~8 seconds (default): 2 bubbles every 100ms = 20/sec.
      // Slightly lighter on coarse-pointer devices.
      const spawnCount = isCoarsePointer ? 140 : 160;
      let handledTap = false;

      activeFlood = startFlood(playArea, {
        messages: placeholderMessages,
        maxBubbles: 120,
        spawnCount,
        spawnIntervalMs: 100,
        spawnBatchSize: 2,
        spawnSpread: 140,
        floodSpawnSpread: 600,
        specialBubbles: [
          {
            text: "hey... are you there? \u{1F497}",
            senderId: "becky",
            spawnIndex: 50, // spawns mid-flood so plenty of messages land on top and bury it
            tappable: true,
            canEscape: false, // cannot be flicked out of frame
            color: "pink",
          },
        ],
        onSpecialTapped() {
          if (handledTap) return;
          handledTap = true;
          // Stop the flood, mark done, then go to Becky's chat (short fade).
          updateState({ flood1Done: true });
          const floodLayer = getFloodLayer();
          if (floodLayer) floodLayer.classList.add("is-leaving");
          setTimeout(() => {
            stopActiveFlood();
            if (floodLayer) floodLayer.classList.remove("is-leaving");
            if (window.lovelettuh && typeof window.lovelettuh.openConversation === "function") {
              window.lovelettuh.openConversation("becky-chat");
            }
          }, 180);
        },
      });
    },
    flood2() {
      // Stage 6 will start flood 2 + shatter here.
      console.log("[event] flood2 (placeholder)");
    },
  };

  const fn = events[name];
  if (typeof fn !== "function") {
    console.warn("Unknown event:", name);
    return;
  }
  return fn(context);
}
