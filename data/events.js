// Scripted events. A scene/chat can call runEvent("name") and the event is
// defined here in one place.
import { startFlood } from "../core/flood.js";
import { placeholderMessages } from "./messages.js";
import { shatterBubble, shatterScreenShake } from "../core/shatter.js";

const SCENE_STATE_KEY = "lovelettuh:scene-state";
function readSceneState() {
  try {
    const raw = localStorage.getItem(SCENE_STATE_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    return saved && typeof saved === "object" ? saved : {};
  } catch (error) {
    return {};
  }
}
function writeSceneState(patch) {
  try {
    const current = readSceneState();
    localStorage.setItem(SCENE_STATE_KEY, JSON.stringify({ ...current, ...patch }));
  } catch (error) {
    // ignore
  }
}

let activeFlood = null;
let flood2State = null;

function getFloodLayer() {
  return document.getElementById("flood-layer");
}

export function stopActiveFlood() {
  if (activeFlood) {
    activeFlood.stopFlood();
    activeFlood = null;
  }
  flood2State = null;
  const layer = getFloodLayer();
  if (layer) {
    layer.hidden = true;
    layer.classList.remove("is-leaving");
    layer.replaceChildren();
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveChatContext(context) {
  // Support both (name, context) and (name, action, context) call shapes.
  if (context && typeof context.getActiveChatView === "function") return context;
  return (window.lovelettuh && window.lovelettuh.chatContext) || {};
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
      const sceneState = readSceneState();
      if (sceneState && (sceneState.flood2Done || sceneState.shattered)) {
        // Already done: make sure chat is usable and don't repeat.
        const ctx = resolveChatContext(context);
        const chatView = ctx.getActiveChatView ? ctx.getActiveChatView() : null;
        if (chatView && typeof chatView.setInputEnabled === "function") {
          chatView.setInputEnabled(true);
        }
        // Ensure fragment slots exist.
        if (!Array.isArray(sceneState.fragments) || sceneState.fragments.length !== 3) {
          writeSceneState({
            fragments: [
              { id: "fragment-1", found: false },
              { id: "fragment-2", found: false },
              { id: "fragment-3", found: false },
            ],
          });
        }
        return;
      }

      const ctx = resolveChatContext(context);
      const chatView = ctx.getActiveChatView ? ctx.getActiveChatView() : null;
      const container = chatView && chatView.element ? chatView.element : document.querySelector(".chat-view");
      if (!container) {
        console.warn("flood2: no active chat view");
        return;
      }

      // Find the Becky date message bubble to shatter.
      const targetMsg = container.querySelector('[data-message-key="becky-date"]');
      const targetBubble = targetMsg ? (targetMsg.querySelector(".chat-bubble") || targetMsg) : null;
      if (!targetBubble) {
        console.warn("flood2: becky-date message not found");
        return;
      }

      // Disable chat input/choices during the scripted moment.
      if (chatView && typeof chatView.setInputEnabled === "function") {
        chatView.setInputEnabled(false);
      }

      const layer = getFloodLayer();
      if (!layer) return;
      stopActiveFlood();
      layer.hidden = false;
      layer.replaceChildren();

      const playArea = document.createElement("div");
      playArea.className = "flood-play-area";
      layer.append(playArea);

      const isCoarsePointer = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      const spawnCount = isCoarsePointer ? 120 : 160;
      let shattered = false;
      let targetBody = null;
      let targetPlaced = false;

      function placeTargetBody(world) {
        const areaRect = playArea.getBoundingClientRect();
        const r = targetBubble.getBoundingClientRect();
        const x = r.left - areaRect.left + r.width / 2;
        const y = r.top - areaRect.top + r.height / 2;
        // Sensor so we detect overlap/collision without blocking bubbles.
        // Category 0x0001 (bubble) so existing flood bubbles collide with it.
        const body = window.Matter.Bodies.rectangle(x, y, r.width, r.height, {
          isStatic: true,
          isSensor: true,
          label: "shatter-target",
          collisionFilter: { category: 0x0001, mask: 0x0001 },
        });
        body.plugin = { isTarget: true };
        window.Matter.World.add(world, body);
        return body;
      }

      function finalizeAftermath() {
        // Remove shatter pieces from the physics world / DOM.
        if (flood2State && flood2State.result && typeof flood2State.result.destroy === "function") {
          flood2State.result.destroy();
          flood2State.result = null;
        }
        stopActiveFlood();
        // Leave the chat in a normal usable state.
        if (chatView && typeof chatView.setInputEnabled === "function") {
          chatView.setInputEnabled(true);
        }
        // Persist fragment slots (not found yet). No fragment UI in this stage.
        writeSceneState({
          flood2Done: true,
          shattered: true,
          fragments: [
            { id: "fragment-1", found: false },
            { id: "fragment-2", found: false },
            { id: "fragment-3", found: false },
          ],
        });
        // Show a simple aftermath message in the chat.
        if (chatView && typeof chatView.appendSystemMessage === "function") {
          chatView.appendSystemMessage("Becky's message is gone. Find the pieces.");
        } else {
          // Fallback: small alert-like message.
          const note = document.createElement("div");
          note.className = "chat-system-note";
          note.textContent = "Becky's message is gone. Find the pieces.";
          (chatView && chatView.element ? chatView.element : container).append(note);
        }
      }

      function showAftermathBanner() {
        const banner = document.createElement("div");
        banner.className = "flood-aftermath-banner";
        banner.innerHTML = '<p class="flood-aftermath-text">Becky\'s message shattered. Flick the messages away, then continue.</p>';
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "scene-button flood-aftermath-btn";
        btn.textContent = "Continue";
        btn.addEventListener("click", () => {
          finalizeAftermath();
        });
        banner.append(btn);
        layer.append(banner);
      }

      function doShatter() {
        if (shattered || !activeFlood) return;
        shattered = true;
        const world = activeFlood.world;
        if (targetBody) {
          window.Matter.World.remove(world, targetBody);
          targetBody = null;
        }
        shatterScreenShake(container);
        const result = shatterBubble(targetBubble, { world, container: playArea });
        flood2State = { result };
        writeSceneState({ flood2Done: true, shattered: true });
        // Aftermath: flood stays, player can clear it, then presses Continue.
        showAftermathBanner();
      }

      activeFlood = startFlood(playArea, {
        messages: placeholderMessages,
        maxBubbles: 140,
        spawnCount,
        spawnIntervalMs: 90,
        spawnBatchSize: 2,
        spawnSpread: 140,
        floodSpawnSpread: 700,
        onCollision(pair) {
          if (shattered) return;
          // Lazily place the target body once the flood world is ready.
          if (!targetPlaced && activeFlood) {
            targetPlaced = true;
            targetBody = placeTargetBody(activeFlood.world);
          }
          if (!targetBody) return;
          const a = pair.bodyA;
          const b = pair.bodyB;
          const hitTarget = (a === targetBody || b === targetBody);
          if (!hitTarget) return;
          const other = a === targetBody ? b : a;
          if (other && other.plugin && other.plugin.bubble) {
            doShatter();
          }
        },
        onTick() {
          // Keep shatter pieces moving in the same physics world as the flood.
          if (flood2State && flood2State.result && typeof flood2State.result.render === "function") {
            flood2State.result.render();
          }
        },
      });

      // Place the target body after layout settles (primary path).
      requestAnimationFrame(() => {
        if (!activeFlood || shattered || targetPlaced) return;
        targetPlaced = true;
        targetBody = placeTargetBody(activeFlood.world);
      });

      // Fallback: if no collision triggers (e.g. missed), shatter after enough messages.
      wait(4500).then(() => {
        if (!shattered && activeFlood) doShatter();
      });
    },
  };

  const fn = events[name];
  if (typeof fn !== "function") {
    console.warn("Unknown event:", name);
    return;
  }
  return fn(context);
}
