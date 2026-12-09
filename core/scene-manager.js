// Tiny scene manager. Scenes are simple modules in /scenes that render into a
// full-screen overlay. The current scene is stored in one central state object
// and persisted so a reload doesn't break it.

import { introScene } from "../scenes/intro.js";
import { runEvent } from "../data/events.js";

const STORAGE_KEY = "lovelettuh:scene-state";

const scenes = {
  intro: introScene,
};

function loadState() {
  const empty = { scene: null, introDone: false, flood1Done: false, flood2Done: false, shattered: false };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object") return empty;
    return {
      scene: typeof saved.scene === "string" ? saved.scene : null,
      introDone: Boolean(saved.introDone),
      flood1Done: Boolean(saved.flood1Done),
      flood2Done: Boolean(saved.flood2Done),
      shattered: Boolean(saved.shattered),
    };
  } catch (error) {
    return empty;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    // ignore
  }
}

export const state = loadState();

let layerEl = null;
let active = null; // { name, api }

function getLayer() {
  if (layerEl) return layerEl;
  layerEl = document.getElementById("scene-layer");
  return layerEl;
}

export function getSceneState() {
  return state;
}

export function updateSceneState(patch) {
  Object.assign(state, patch);
  saveState();
}

export function goToScene(name) {
  const layer = getLayer();
  const scene = scenes[name];
  if (!layer || !scene) {
    console.warn("Unknown scene:", name);
    return;
  }

  // Leave current scene.
  if (active && active.api && typeof active.api.leave === "function") {
    active.api.leave();
  }
  layer.replaceChildren();
  layer.hidden = false;
  layer.dataset.scene = name;

  const context = {
    layer,
    state,
    updateState: updateSceneState,
    goToScene,
    runEvent: (eventName, payload) => runEvent(eventName, { ...context, payload }),
  };

  const api = scene.enter(context) || {};
  active = { name, api };
  state.scene = name;
  saveState();
}

export function leaveScene() {
  const layer = getLayer();
  if (active && active.api && typeof active.api.leave === "function") {
    active.api.leave();
  }
  if (layer) {
    layer.replaceChildren();
    layer.hidden = true;
    delete layer.dataset.scene;
  }
  active = null;
  state.scene = null;
  saveState();
}

// Hash routing: #/intro opens the intro scene. Other hashes are ignored here
// (the app shell handles its own state). This keeps QR addresses working.
export function handleRoute() {
  const hash = location.hash || "";
  if (hash === "#/intro") {
    // Default: replay intro even if done, so the QR always works (open question default).
    goToScene("intro");
    return;
  }
  // No scene route: leave scene overlay if one is showing.
  if (active) leaveScene();
}

export function initSceneManager() {
  window.addEventListener("hashchange", handleRoute);
  handleRoute();
}
