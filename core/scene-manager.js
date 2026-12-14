import { introScene } from "../scenes/intro.js";
import { runEvent, stopActiveFlood } from "../data/events.js";
import { introContent } from "../data/intro.js";

const STORAGE_KEY = "lovelettuh:scene-state";

const scenes = {
  intro: introScene,
};

function createDefaultIntroProfile() {
  return {
    username: "",
    age: introContent.age.defaultValue,
    gender: introContent.gender.value,
    sexuality: introContent.sexuality.value,
    movie: null,
    music: null,
    ornament: "",
    // Picture ids in the order the player chose them.
    chosenPictures: [],
    // Which intro/profile-creation page the player is on.
    introPage: "cutscene",
  };
}

function normalizeIntroProfile(saved) {
  const defaults = createDefaultIntroProfile();
  const source = saved && typeof saved === "object" ? saved : {};

  const username =
    typeof source.username === "string"
      ? source.username.trim().slice(0, introContent.name.maxLength)
      : defaults.username;

  const ageRaw = Number(source.age);
  const age =
    Number.isFinite(ageRaw) && ageRaw >= introContent.age.min && ageRaw <= introContent.age.max
      ? Math.round(ageRaw)
      : defaults.age;

  const movieIds = new Set(introContent.movie.options.map((option) => option.id));
  const musicIds = new Set(introContent.music.options.map((option) => option.id));
  const pictureIds = new Set(introContent.pictures.map((picture) => picture.id));

  const movie = typeof source.movie === "string" && movieIds.has(source.movie) ? source.movie : null;
  const music = typeof source.music === "string" && musicIds.has(source.music) ? source.music : null;
  const ornament =
    typeof source.ornament === "string"
      ? source.ornament.slice(0, introContent.ornament.maxLength)
      : defaults.ornament;

  const chosenPictures = Array.isArray(source.chosenPictures)
    ? source.chosenPictures
        .filter((id, index, list) => typeof id === "string" && pictureIds.has(id) && list.indexOf(id) === index)
        .slice(0, introContent.picturePickCount)
    : defaults.chosenPictures;

  const allowedPages = new Set(["cutscene", "logo", "basics", "favorites", "pictures", "final"]);
  const introPage =
    typeof source.introPage === "string" && allowedPages.has(source.introPage)
      ? source.introPage
      : defaults.introPage;

  return {
    username,
    age,
    // Locked choices are always the fixed values from data.
    gender: defaults.gender,
    sexuality: defaults.sexuality,
    movie,
    music,
    ornament,
    chosenPictures,
    introPage,
  };
}

function loadState() {
  const empty = {
    scene: null,
    introDone: false,
    flood1Done: false,
    flood2Done: false,
    shattered: false,
    introProfile: createDefaultIntroProfile(),
  };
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
      introProfile: normalizeIntroProfile(saved.introProfile),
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
  // Deep-merge introProfile so callers can update one answer at a time.
  if (patch && patch.introProfile && typeof patch.introProfile === "object") {
    state.introProfile = normalizeIntroProfile({ ...state.introProfile, ...patch.introProfile });
    const { introProfile, ...rest } = patch;
    Object.assign(state, rest);
  } else {
    Object.assign(state, patch);
  }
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
function resetIntroProfile() {
  // Replay from the start and overwrite answers, without breaking the rest of
  // the scene state (flood/fragment progress stays intact).
  // Stop any active flood so re-scanning intro never leaves a stuck overlay.
  stopActiveFlood();
  updateSceneState({
    introDone: false,
    scene: "intro",
    introProfile: createDefaultIntroProfile(),
  });
}

export function handleRoute() {
  const hash = location.hash || "";
  if (hash === "#/intro") {
    // Scanning the intro QR again after intro was done: replay from the start
    // and overwrite the answers, without breaking the rest of the state.
    if (state.introDone) {
      resetIntroProfile();
    }
    goToScene("intro");
    return;
  }
  // No scene route: leave scene overlay if one is showing.
  if (active) leaveScene();
}

function handlePopState() {
  const hash = location.hash || "";
  if (hash === "#/intro") {
    // Hash is still intro (or returned to it) - let normal route handle it.
    handleRoute();
    return;
  }
  // Browser back inside the creation flow: step back a page instead of
  // dropping out of the intro. Final screen is a point of no return.
  if (active && active.name === "intro" && !state.introDone) {
    const page = state.introProfile && state.introProfile.introPage;
    const order = ["cutscene", "logo", "basics", "favorites", "pictures"];
    const idx = order.indexOf(page);
    if (idx > 0) {
      updateSceneState({ introProfile: { introPage: order[idx - 1] } });
      history.pushState(history.state, "", "#/intro");
      goToScene("intro");
      return;
    }
    if (page === "final") {
      // Point of no return: keep the final screen.
      history.pushState(history.state, "", "#/intro");
      goToScene("intro");
      return;
    }
    // cutscene (or unknown): allow leaving the intro route.
  }
  if (active) leaveScene();
}

export function initSceneManager() {
  window.addEventListener("hashchange", handleRoute);
  window.addEventListener("popstate", handlePopState);
  handleRoute();
}

