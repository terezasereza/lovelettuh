// Scripted events. A scene/chat can call runEvent("name") and the event is
// defined here in one place.
import { startFlood } from "../core/flood.js";
import { placeholderMessages } from "./messages.js";
import { inboxFlow } from "./inbox.js";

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
function refreshInbox() {
  if (window.lovelettuh && typeof window.lovelettuh.refreshInbox === "function") {
    window.lovelettuh.refreshInbox();
  }
}
function updateCentralState(patch) {
  if (window.lovelettuh && typeof window.lovelettuh.updateSceneState === "function") {
    window.lovelettuh.updateSceneState(patch);
  } else {
    writeSceneState(patch);
  }
  refreshInbox();
}

function currentSceneState() {
  if (window.lovelettuh && typeof window.lovelettuh.getSceneState === "function") {
    return window.lovelettuh.getSceneState();
  }
  return readSceneState();
}

// --- Inbox arrival sequence -------------------------------------------------
// After profile creation: Tom arrives after a delay. After the player closes
// Tom's chat, one more man appears and the sequence waits. After the player
// opens and closes that second man's chat, the rest arrive automatically and
// faster each time. Once they are all in the inbox, the screen shakes and the
// flood becomes due; it starts as soon as the inbox is actually visible.

const inboxTimers = { tom: null, man: null, flood: null };

function clearInboxTimer(name) {
  if (inboxTimers[name]) {
    clearTimeout(inboxTimers[name]);
    inboxTimers[name] = null;
  }
}

function clearInboxTimers() {
  clearInboxTimer("tom");
  clearInboxTimer("man");
  clearInboxTimer("flood");
}

function scheduleTomReveal(delay) {
  clearInboxTimer("tom");
  inboxTimers.tom = setTimeout(() => {
    inboxTimers.tom = null;
    revealTom();
  }, Math.max(0, delay));
}

function revealTom() {
  const sceneState = currentSceneState();
  if (!sceneState.inboxStarted || sceneState.flood1Done || sceneState.tomRevealed) return;
  updateCentralState({ tomRevealed: true, tomRevealAt: 0 });
}

function scheduleSecondMan(delay) {
  clearInboxTimer("man");
  inboxTimers.man = setTimeout(() => {
    inboxTimers.man = null;
    revealSecondMan();
  }, Math.max(0, delay));
}

function revealSecondMan() {
  const sceneState = currentSceneState();
  if (
    !sceneState.inboxStarted ||
    sceneState.flood1Done ||
    !sceneState.tomChatClosed ||
    sceneState.secondManClosed
  ) {
    return;
  }
  if ((Number(sceneState.menRevealed) || 0) >= 1) return;
  updateCentralState({ menRevealed: 1 });
}

function scheduleNextMan(delay) {
  clearInboxTimer("man");
  inboxTimers.man = setTimeout(() => {
    inboxTimers.man = null;
    revealNextMan();
  }, Math.max(0, delay));
}

// Delay before the next man in the automatic cascade. `revealed` is how many
// of the other men are already in the inbox (1 = only the second man).
function cascadeDelayFor(revealed) {
  const step = Math.max(0, revealed - 1);
  const delay =
    inboxFlow.manCascadeStartMs * Math.pow(inboxFlow.manCascadeSpeedup, step);
  return Math.max(inboxFlow.manCascadeMinMs, Math.round(delay));
}

function scheduleFloodCheck(delay) {
  clearInboxTimer("flood");
  inboxTimers.flood = setTimeout(() => {
    inboxTimers.flood = null;
    tryStartPendingFlood();
  }, Math.max(0, delay));
}

function markFloodDue() {
  updateCentralState({
    floodPending: true,
    floodDueAt: Date.now() + inboxFlow.floodShakeLeadMs,
  });
  scheduleFloodCheck(inboxFlow.floodShakeLeadMs);
}

function revealNextMan() {
  const sceneState = currentSceneState();
  if (
    !sceneState.inboxStarted ||
    sceneState.flood1Done ||
    !sceneState.tomChatClosed ||
    !sceneState.secondManClosed
  ) {
    return;
  }

  const total = inboxFlow.otherConversationIds.length;
  const current = Math.min(Number(sceneState.menRevealed) || 0, total);
  if (current >= total) return;

  const next = current + 1;
  if (next >= total) {
    // Last man is in the inbox: screen shake starts and flood 1 becomes due
    // after a few seconds.
    updateCentralState({ menRevealed: next });
    markFloodDue();
  } else {
    updateCentralState({ menRevealed: next });
    scheduleNextMan(cascadeDelayFor(next));
  }
}

function startInboxSequence(context = {}) {
  const updateState = context.updateState || updateCentralState;
  clearInboxTimers();
  const now = Date.now();

  updateState({
    inboxStarted: true,
    tomRevealed: false,
    tomChatClosed: false,
    secondManClosed: false,
    menRevealed: 0,
    floodPending: false,
    floodDueAt: 0,
    tomRevealAt: now + inboxFlow.tomDelayMs,
  });

  if (window.lovelettuh && typeof window.lovelettuh.showInbox === "function") {
    window.lovelettuh.showInbox();
  }
  refreshInbox();
  scheduleTomReveal(inboxFlow.tomDelayMs);
}

// Called by the shell when any conversation is closed.
export function notifyChatClosed(conversationId) {
  const sceneState = currentSceneState();
  if (!sceneState.inboxStarted || sceneState.flood1Done) return;

  if (conversationId === inboxFlow.tomConversationId) {
    if (!sceneState.tomRevealed || sceneState.tomChatClosed) return;
    updateCentralState({ tomChatClosed: true });
    scheduleSecondMan(inboxFlow.secondManDelayMs);
    return;
  }

  // Closing the second man's chat starts the accelerating cascade.
  const secondManId = inboxFlow.otherConversationIds[0];
  if (conversationId !== secondManId) return;
  if (!sceneState.tomChatClosed || sceneState.secondManClosed) return;
  if ((Number(sceneState.menRevealed) || 0) < 1) return;

  updateCentralState({ secondManClosed: true });

  const total = inboxFlow.otherConversationIds.length;
  if (total <= 1) {
    markFloodDue();
  } else {
    scheduleNextMan(cascadeDelayFor(1));
  }
}

// Starts flood 1 if it is due and the player is looking at the inbox.
export function tryStartPendingFlood() {
  const sceneState = currentSceneState();
  if (!sceneState.inboxStarted || !sceneState.floodPending || sceneState.flood1Done) {
    return false;
  }
  if (Date.now() < (Number(sceneState.floodDueAt) || 0)) return false;

  const inboxVisible =
    window.lovelettuh &&
    typeof window.lovelettuh.isInboxVisible === "function" &&
    window.lovelettuh.isInboxVisible();
  if (!inboxVisible) return false;

  clearInboxTimer("flood");
  updateCentralState({ floodPending: false, floodDueAt: 0 });
  runEvent("flood1", { state: currentSceneState(), updateState: updateCentralState });
  return true;
}

// Resumes the inbox sequence after a reload.
export function resumeInboxFlow() {
  const sceneState = currentSceneState();
  if (!sceneState.inboxStarted || sceneState.flood1Done) return;

  const total = inboxFlow.otherConversationIds.length;

  const revealed = Math.min(Number(sceneState.menRevealed) || 0, total);

  if (!sceneState.tomRevealed) {
    const dueAt = Number(sceneState.tomRevealAt) || Date.now();
    scheduleTomReveal(Math.max(0, dueAt - Date.now()));
  } else if (!sceneState.tomChatClosed) {
    // Waiting for the player to open and close Tom's chat; the shell notifies
    // us via notifyChatClosed() when that happens.
  } else if (revealed < 1) {
    scheduleSecondMan(inboxFlow.secondManDelayMs);
  } else if (!sceneState.secondManClosed) {
    // Waiting for the player to open and close the second man's chat.
  } else if (revealed < total) {
    scheduleNextMan(cascadeDelayFor(revealed));
  } else if (!sceneState.floodPending) {
    markFloodDue();
  } else {
    const dueAt = Number(sceneState.floodDueAt) || 0;
    if (dueAt > Date.now()) scheduleFloodCheck(dueAt - Date.now());
    else tryStartPendingFlood();
  }
}

let activeFlood = null;

function getFloodLayer() {
  return document.getElementById("flood-layer");
}

export function stopActiveFlood() {
  if (activeFlood) {
    activeFlood.stopFlood();
    activeFlood = null;
  }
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
    startInbox() {
      startInboxSequence(context);
    },

    flood1() {
      const sceneState = context.state || currentSceneState();
      const updateState = context.updateState || updateCentralState;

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
      const ctx = resolveChatContext(context);
      const chatView = ctx.getActiveChatView ? ctx.getActiveChatView() : null;

      // Already happened: don't repeat the flood/cutscene; keep chat usable.
      if (sceneState && (sceneState.flood2Done || sceneState.shattered)) {
        if (chatView && typeof chatView.setInputEnabled === "function") {
          chatView.setInputEnabled(true);
        }
        if (chatView && typeof chatView.showBrokenMessage === "function") {
          chatView.showBrokenMessage("becky-date");
        }
        return;
      }

      const container =
        chatView && chatView.element ? chatView.element : document.querySelector(".chat-view");
      if (!container) {
        console.warn("flood2: no active chat view");
        return;
      }

      // Find the Becky date message bubble that the falling messages must hit.
      const targetMsg = container.querySelector(
        '[data-message-key="becky-date"], [data-message-id="becky-date"]'
      );
      const targetBubble = targetMsg ? targetMsg.querySelector(".chat-bubble") || targetMsg : null;
      if (!targetBubble) {
        console.warn("flood2: becky-date message not found");
        return;
      }

      const layer = getFloodLayer();
      if (!layer) return;
      stopActiveFlood();
      layer.hidden = false;
      layer.replaceChildren();

      const playArea = document.createElement("div");
      playArea.className = "flood-play-area";
      layer.append(playArea);

      const isCoarsePointer =
        window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      const spawnCount = isCoarsePointer ? 120 : 160;

      let triggered = false;
      let targetBody = null;
      let targetPlaced = false;

      function placeTargetBody(world) {
        const areaRect = playArea.getBoundingClientRect();
        const r = targetBubble.getBoundingClientRect();
        const x = r.left - areaRect.left + r.width / 2;
        const y = r.top - areaRect.top + r.height / 2;
        // Sensor so we detect the hit without blocking the falling bubbles.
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

      function triggerCutscene() {
        if (triggered) return;
        triggered = true;
        // Impact: the flood 2 screen shake stops immediately (no fade).
        if (window.lovelettuh && typeof window.lovelettuh.stopShakeInstantly === "function") {
          window.lovelettuh.stopShakeInstantly();
        }
        if (targetBody && activeFlood) {
          window.Matter.World.remove(activeFlood.world, targetBody);
          targetBody = null;
        }
        const playCutscene =
          window.lovelettuh && window.lovelettuh.playShatterCutscene;
        if (typeof playCutscene !== "function") {
          console.warn("flood2: playShatterCutscene is not available");
          return;
        }
        playCutscene(targetBubble, {
          // Clear the flood and swap in the broken-message ghost while the
          // black overlay is still fully opaque, so nothing pops in or shows
          // through during the fade back to the chat.
          onBeforeReturn() {
            stopActiveFlood();
            if (chatView && typeof chatView.showBrokenMessage === "function") {
              chatView.showBrokenMessage("becky-date");
            }
          },
          onFinished() {
            // Cutscene fully returned: keep chat usable and replace the shattered
            // message with the 3-slot broken message.
            stopActiveFlood();
            updateCentralState({ flood2Done: true });
            if (chatView && typeof chatView.showBrokenMessage === "function") {
              chatView.showBrokenMessage("becky-date");
            }
            if (chatView && typeof chatView.setInputEnabled === "function") {
              chatView.setInputEnabled(true);
            }
          },
        });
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
          if (triggered) return;
          // Lazily place the target sensor once the flood world is ready.
          if (!targetPlaced && activeFlood) {
            targetPlaced = true;
            targetBody = placeTargetBody(activeFlood.world);
          }
          if (!targetBody) return;
          const a = pair.bodyA;
          const b = pair.bodyB;
          const hitTarget = a === targetBody || b === targetBody;
          if (!hitTarget) return;
          const other = a === targetBody ? b : a;
          if (other && other.plugin && other.plugin.bubble) {
            triggerCutscene();
          }
        },
      });

      // Place the target sensor after layout settles (primary path).
      requestAnimationFrame(() => {
        if (!activeFlood || triggered || targetPlaced) return;
        targetPlaced = true;
        targetBody = placeTargetBody(activeFlood.world);
      });

      // Fallback: if no collision triggers (e.g. missed), start after a beat.
      wait(4500).then(() => {
        if (!triggered && activeFlood) triggerCutscene();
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
