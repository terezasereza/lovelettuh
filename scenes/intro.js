// Intro scene: cutscene (A) -> logo (B) -> profile pages (C/D/E) -> final (F).
// Stage 4 builds Page 1 (basics) with validation + persistence.

import { introContent } from "../data/intro.js";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderCutscene({ layer, state, updateState, render }) {
  const wrap = el("div", "scene scene-intro");
  const card = el("div", "scene-card");

  const eyebrow = el("p", "scene-eyebrow", introContent.appName);
  const heading = el("h2", "scene-heading", "Alice");
  const textWrap = el("div", "scene-text-sequence");

  const lines = introContent.cutsceneLines;
  let revealed = 0;
  const lineEls = lines.map((line) => {
    const p = el("p", "scene-text scene-text--reveal", line);
    p.hidden = true;
    textWrap.append(p);
    return p;
  });

  const actions = el("div", "scene-actions");
  const hint = el("p", "scene-hint", "Tap to continue");
  const continueBtn = el("button", "scene-button scene-button--primary", "Continue");
  continueBtn.type = "button";
  continueBtn.hidden = true;

  actions.append(hint, continueBtn);
  card.append(eyebrow, heading, textWrap, actions);
  wrap.append(card);
  layer.append(wrap);

  let timer = null;
  function revealNext() {
    if (revealed >= lines.length) return;
    lineEls[revealed].hidden = false;
    revealed += 1;
    const done = revealed >= lines.length;
    hint.hidden = done;
    continueBtn.hidden = !done;
    if (!done) {
      clearTimeout(timer);
      timer = setTimeout(revealNext, 1400);
    }
  }
  function onAdvance(event) {
    if (event.target.closest(".scene-button")) return;
    if (revealed >= lines.length) return;
    clearTimeout(timer);
    revealNext();
  }
  revealNext();
  wrap.addEventListener("click", onAdvance);
  wrap.addEventListener("keydown", (event) => {
    if ((event.key === "Enter" || event.key === " ") && revealed < lines.length) {
      event.preventDefault();
      clearTimeout(timer);
      revealNext();
    }
  });
  continueBtn.addEventListener("click", () => {
    updateState({ introProfile: { introPage: "logo" } });
    render();
  });

  return { leave() { clearTimeout(timer); wrap.removeEventListener("click", onAdvance); } };
}

function renderLogo({ layer, updateState, render }) {
  const wrap = el("div", "scene scene-intro");
  const card = el("div", "scene-card scene-card--logo");

  card.append(
    el("p", "scene-eyebrow", "Welcome to"),
    el("h2", "scene-heading scene-heading--logo", introContent.appName),
    el("p", "scene-text scene-tagline", introContent.tagline)
  );

  const actions = el("div", "scene-actions");
  const createBtn = el("button", "scene-button scene-button--primary", "Create profile");
  createBtn.type = "button";
  createBtn.addEventListener("click", () => {
    updateState({ introProfile: { introPage: "basics" } });
    render();
  });
  actions.append(createBtn);
  card.append(actions);
  wrap.append(card);
  layer.append(wrap);
  return {};
}

// Reusable layout for the 3 profile-creation pages.
// config: { title, subtitle, stepIndex, stepTotal, onBack, onNext, nextLabel, nextDisabled, renderBody(contentEl, api) }
function renderProfileShell(layer, config) {
  const wrap = el("div", "scene scene-profile");
  const card = el("div", "scene-card scene-card--profile");

  const progress = el("div", "scene-progress");
  progress.setAttribute("aria-label", `Page ${config.stepIndex + 1} of ${config.stepTotal}`);
  for (let i = 0; i < config.stepTotal; i += 1) {
    const dot = el("span", "scene-progress-dot");
    if (i === config.stepIndex) dot.classList.add("is-current");
    if (i < config.stepIndex) dot.classList.add("is-done");
    progress.append(dot);
  }
  const stepLabel = el("p", "scene-step-label", `Page ${config.stepIndex + 1} of ${config.stepTotal}`);

  const heading = el("h2", "scene-heading scene-heading--page", config.title);
  card.append(progress, stepLabel, heading);
  if (config.subtitle) card.append(el("p", "scene-text scene-subtitle", config.subtitle));

  const content = el("div", "scene-page-content");
  card.append(content);

  const nav = el("div", "scene-nav");
  const backBtn = el("button", "scene-button scene-button--secondary", "Back");
  backBtn.type = "button";
  backBtn.addEventListener("click", config.onBack);

  const nextBtn = el("button", "scene-button scene-button--primary", config.nextLabel || "Next");
  nextBtn.type = "button";
  nextBtn.disabled = Boolean(config.nextDisabled);
  nextBtn.addEventListener("click", () => {
    if (nextBtn.disabled) return;
    config.onNext();
  });

  nav.append(backBtn, nextBtn);
  card.append(nav);
  wrap.append(card);
  layer.append(wrap);

  const api = {
    setNextDisabled(disabled) {
      nextBtn.disabled = Boolean(disabled);
    },
  };
  if (typeof config.renderBody === "function") config.renderBody(content, api);
  return { wrap, content, nextBtn, backBtn };
}

const PAGES = ["basics", "favorites", "pictures"];
const PAGE_TITLES = {
  basics: "The basics",
  favorites: "Your favorites",
  pictures: "Your pictures",
};
const PAGE_SUBTITLES = {
  basics: "Tell us a bit about you.",
  favorites: "A few things you love.",
  pictures: "Choose 2 pictures for your profile.",
};

function isNameValid(username) {
  return typeof username === "string" && username.trim().length > 0;
}

function isAgeValid(age) {
  const n = Number(age);
  return Number.isFinite(n) && n >= introContent.age.min && n <= introContent.age.max;
}

function renderBasics(content, { state, updateState, api }) {
  const profile = state.introProfile;

  // Name
  const nameField = el("div", "scene-field");
  const nameLabel = el("label", "scene-label", introContent.name.label);
  nameLabel.htmlFor = "intro-name";
  const nameInput = document.createElement("input");
  nameInput.id = "intro-name";
  nameInput.className = "scene-input";
  nameInput.type = "text";
  nameInput.placeholder = introContent.name.placeholder;
  nameInput.maxLength = introContent.name.maxLength;
  nameInput.autocomplete = "nickname";
  nameInput.value = profile.username || "";
  const nameHelp = el("p", "scene-field-help", `${introContent.name.maxLength} characters max.`);
  nameField.append(nameLabel, nameInput, nameHelp);

  // Age
  const ageField = el("div", "scene-field");
  const ageLabel = el("label", "scene-label", introContent.age.label);
  ageLabel.htmlFor = "intro-age";
  const ageSelect = document.createElement("select");
  ageSelect.id = "intro-age";
  ageSelect.className = "scene-input scene-select";
  for (let age = introContent.age.min; age <= introContent.age.max; age += 1) {
    const opt = document.createElement("option");
    opt.value = String(age);
    opt.textContent = String(age);
    ageSelect.append(opt);
  }
  ageSelect.value = String(isAgeValid(profile.age) ? profile.age : introContent.age.defaultValue);
  ageField.append(ageLabel, ageSelect);

  // Gender (locked)
  const genderField = el("div", "scene-field");
  const genderLabel = el("label", "scene-label", introContent.gender.label);
  genderLabel.htmlFor = "intro-gender";
  const genderInput = document.createElement("input");
  genderInput.id = "intro-gender";
  genderInput.className = "scene-input is-locked";
  genderInput.type = "text";
  genderInput.value = introContent.gender.display;
  genderInput.disabled = true;
  const genderHelp = el("p", "scene-field-help", introContent.gender.lockedHelp || "This can't be changed.");
  genderField.append(genderLabel, genderInput, genderHelp);

  // Sexuality (locked)
  const sexualityField = el("div", "scene-field");
  const sexualityLabel = el("label", "scene-label", introContent.sexuality.label);
  sexualityLabel.htmlFor = "intro-sexuality";
  const sexualityInput = document.createElement("input");
  sexualityInput.id = "intro-sexuality";
  sexualityInput.className = "scene-input is-locked";
  sexualityInput.type = "text";
  sexualityInput.value = introContent.sexuality.display;
  sexualityInput.disabled = true;
  const sexualityHelp = el("p", "scene-field-help", introContent.sexuality.lockedHelp || "This can't be changed.");
  sexualityField.append(sexualityLabel, sexualityInput, sexualityHelp);

  content.append(nameField, ageField, genderField, sexualityField);

  function sync() {
    const username = nameInput.value;
    const age = Number(ageSelect.value);
    // Persist as the user types/selects. Username is stored trimmed of trailing
    // spaces only on next? We keep the raw-ish value but cap length; validation
    // requires non-whitespace. Storing the typed value preserves what they see.
    updateState({
      introProfile: {
        username: username.slice(0, introContent.name.maxLength),
        age: isAgeValid(age) ? age : introContent.age.defaultValue,
      },
    });
    api.setNextDisabled(!isNameValid(username) || !isAgeValid(age));
  }

  nameInput.addEventListener("input", sync);
  ageSelect.addEventListener("change", sync);

  // Initial validation (covers prefilled/default state).
  sync();
}

function isFavoritesValid(profile) {
  const movieIds = new Set(introContent.movie.options.map((option) => option.id));
  const musicIds = new Set(introContent.music.options.map((option) => option.id));
  const hasMovie = typeof profile.movie === "string" && movieIds.has(profile.movie);
  const hasMusic = typeof profile.music === "string" && musicIds.has(profile.music);
  const hasOrnament = typeof profile.ornament === "string" && profile.ornament.trim().length > 0;
  return hasMovie && hasMusic && hasOrnament;
}

function isPicturesValid(profile) {
  const ids = new Set(introContent.pictures.map((picture) => picture.id));
  const chosen = Array.isArray(profile.chosenPictures) ? profile.chosenPictures : [];
  return (
    chosen.length === introContent.picturePickCount &&
    chosen.every((id, index) => typeof id === "string" && ids.has(id) && chosen.indexOf(id) === index)
  );
}

function renderChoiceGroup({ label, name, options, selectedId, onSelect }) {
  const field = el("div", "scene-field");
  field.append(el("p", "scene-label", label));

  const group = el("div", "scene-choice-group");
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", label);

  options.forEach((option) => {
    const button = el("button", "scene-choice", option.label);
    button.type = "button";
    button.dataset.choiceValue = option.id;
    button.setAttribute("role", "radio");
    const selected = option.id === selectedId;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-checked", selected ? "true" : "false");
    button.addEventListener("click", () => {
      onSelect(option.id);
      group.querySelectorAll(".scene-choice").forEach((btn) => {
        const isSelected = btn.dataset.choiceValue === option.id;
        btn.classList.toggle("is-selected", isSelected);
        btn.setAttribute("aria-checked", isSelected ? "true" : "false");
      });
    });
    group.append(button);
  });

  field.append(group);
  return field;
}

function renderFavorites(content, { state, updateState, api }) {
  const profile = state.introProfile;

  const movieField = renderChoiceGroup({
    label: introContent.movie.label,
    name: "movie",
    options: introContent.movie.options,
    selectedId: profile.movie,
    onSelect(movieId) {
      updateState({ introProfile: { movie: movieId } });
      api.setNextDisabled(!isFavoritesValid({ ...state.introProfile, movie: movieId }));
    },
  });

  const musicField = renderChoiceGroup({
    label: introContent.music.label,
    name: "music",
    options: introContent.music.options,
    selectedId: profile.music,
    onSelect(musicId) {
      updateState({ introProfile: { music: musicId } });
      api.setNextDisabled(!isFavoritesValid({ ...state.introProfile, music: musicId }));
    },
  });

  const ornamentField = el("div", "scene-field");
  const ornamentLabel = el("label", "scene-label", introContent.ornament.prompt);
  ornamentLabel.htmlFor = "intro-ornament";
  const ornamentInput = document.createElement("input");
  ornamentInput.id = "intro-ornament";
  ornamentInput.className = "scene-input";
  ornamentInput.type = "text";
  ornamentInput.maxLength = introContent.ornament.maxLength;
  ornamentInput.placeholder = "Your answer";
  ornamentInput.autocomplete = "off";
  ornamentInput.value = profile.ornament || "";
  const ornamentHelp = el("p", "scene-field-help", `${introContent.ornament.maxLength} characters max.`);
  ornamentField.append(ornamentLabel, ornamentInput, ornamentHelp);

  ornamentInput.addEventListener("input", () => {
    const ornament = ornamentInput.value.slice(0, introContent.ornament.maxLength);
    updateState({ introProfile: { ornament } });
    api.setNextDisabled(!isFavoritesValid({ ...state.introProfile, ornament }));
  });

  content.append(movieField, musicField, ornamentField);
  api.setNextDisabled(!isFavoritesValid(profile));
}

function renderPictures(content, { state, updateState, api }) {
  const profile = state.introProfile;
  const pickCount = introContent.picturePickCount;

  const status = el("p", "scene-field-help scene-pictures-status");
  const grid = el("div", "scene-picture-grid");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Profile pictures");

  function getChosen() {
    return Array.isArray(state.introProfile.chosenPictures) ? state.introProfile.chosenPictures.slice() : [];
  }

  function sync() {
    const chosen = getChosen();
    status.textContent = `Selected ${chosen.length} of ${pickCount}. Tap a picture to select or deselect it.`;
    grid.querySelectorAll(".scene-picture").forEach((btn) => {
      const id = btn.dataset.pictureId;
      const index = chosen.indexOf(id);
      const selected = index !== -1;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-pressed", selected ? "true" : "false");
      const badge = btn.querySelector(".scene-picture-badge");
      badge.textContent = selected ? String(index + 1) : "";
      badge.hidden = !selected;
      btn.disabled = !selected && chosen.length >= pickCount;
      btn.classList.toggle("is-disabled", btn.disabled);
      const label = btn.dataset.pictureLabel || "Picture";
      btn.setAttribute("aria-label", selected ? `${label} (selected ${index + 1})` : label);
      btn.title = label;
    });
    api.setNextDisabled(!isPicturesValid({ ...state.introProfile, chosenPictures: chosen }));
  }

  introContent.pictures.forEach((picture) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "scene-picture";
    btn.dataset.pictureId = picture.id;
    btn.dataset.pictureLabel = picture.label;
    btn.setAttribute("aria-pressed", "false");

    const frame = el("div", "scene-picture-frame");
    const img = document.createElement("img");
    img.className = "scene-picture-img";
    img.src = picture.src;
    img.alt = picture.label;
    img.loading = "lazy";
    img.decoding = "async";
    img.draggable = false;
    img.addEventListener("error", () => {
      frame.classList.add("is-missing");
      img.hidden = true;
      if (!frame.querySelector(".scene-picture-fallback")) {
        frame.append(el("span", "scene-picture-fallback", "Photo missing"));
      }
    });

    const badge = el("span", "scene-picture-badge");
    badge.hidden = true;

    frame.append(img, badge);
    btn.append(frame);

    btn.addEventListener("click", () => {
      const chosen = getChosen();
      const idx = chosen.indexOf(picture.id);
      if (idx !== -1) {
        chosen.splice(idx, 1);
      } else if (chosen.length < pickCount) {
        chosen.push(picture.id);
      } else {
        return; // already full; must deselect one first
      }
      updateState({ introProfile: { chosenPictures: chosen } });
      sync();
    });

    grid.append(btn);
  });

  content.append(status, grid);
  sync();
}

function renderProfilePage({ layer, state, updateState, render }) {
  const page = state.introProfile.introPage;
  const stepIndex = PAGES.indexOf(page);
  const safeIndex = stepIndex < 0 ? 0 : stepIndex;

  const initialNextDisabled =
    page === "basics"
      ? !isNameValid(state.introProfile.username) || !isAgeValid(state.introProfile.age)
      : page === "favorites"
        ? !isFavoritesValid(state.introProfile)
        : page === "pictures"
          ? !isPicturesValid(state.introProfile)
          : false;

  return renderProfileShell(layer, {
    title: PAGE_TITLES[page] || "Profile",
    subtitle: PAGE_SUBTITLES[page] || "",
    stepIndex: safeIndex,
    stepTotal: PAGES.length,
    nextLabel: "Next",
    // Page renderers also update disabled state live as the user answers.
    nextDisabled: initialNextDisabled,
    onBack() {
      if (safeIndex === 0) {
        updateState({ introProfile: { introPage: "logo" } });
      } else {
        updateState({ introProfile: { introPage: PAGES[safeIndex - 1] } });
      }
      render();
    },
    onNext() {
      if (safeIndex < PAGES.length - 1) {
        updateState({ introProfile: { introPage: PAGES[safeIndex + 1] } });
      } else {
        updateState({ introProfile: { introPage: "final" } });
      }
      render();
    },
    renderBody(content, api) {
      if (page === "basics") {
        renderBasics(content, { state, updateState, api });
      } else if (page === "favorites") {
        renderFavorites(content, { state, updateState, api });
      } else if (page === "pictures") {
        renderPictures(content, { state, updateState, api });
      }
    },
  });
}

function renderFinal({ layer, updateState, runEvent }) {
  const wrap = el("div", "scene scene-intro");
  const card = el("div", "scene-card scene-card--logo");

  card.append(
    el("p", "scene-eyebrow", introContent.appName),
    el("h2", "scene-heading", "All set"),
    el("p", "scene-text", introContent.finalText)
  );

  const actions = el("div", "scene-actions");
  const startBtn = el("button", "scene-button scene-button--primary", introContent.finalButton);
  startBtn.type = "button";
  startBtn.addEventListener("click", () => {
    // Point of no return: mark intro done, then start the flood.
    // Clear the hash so a reload doesn't re-enter the intro route, and clear
    // scene state so reload doesn't try to restore the intro scene.
    updateState({ introDone: true, scene: null, introProfile: { introPage: "final" } });
    if (location.hash === "#/intro") {
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    // Hide the scene layer before the flood appears (flood sits above it).
    const sceneLayer = document.getElementById("scene-layer");
    if (sceneLayer) {
      sceneLayer.hidden = true;
      sceneLayer.replaceChildren();
      delete sceneLayer.dataset.scene;
    }
    runEvent("flood1");
  });

  actions.append(startBtn);
  card.append(actions);
  wrap.append(card);
  layer.append(wrap);
  return {};
}

export const introScene = {
  enter(context) {
    let currentApi = null;

    function render() {
      if (currentApi && typeof currentApi.leave === "function") {
        currentApi.leave();
      }
      context.layer.replaceChildren();

      const page = context.state.introProfile && context.state.introProfile.introPage;
      if (page === "cutscene") {
        currentApi = renderCutscene({ ...context, render });
      } else if (page === "logo") {
        currentApi = renderLogo({ ...context, render });
      } else if (page === "basics" || page === "favorites" || page === "pictures") {
        currentApi = renderProfilePage({ ...context, render });
      } else if (page === "final") {
        // A reload on the final screen stays here. If intro was already finished
        // (e.g. after pressing start, or returning to the intro route), replay
        // from the start instead of re-running the flood flow.
        if (context.state && context.state.introDone) {
          context.updateState({ introProfile: { introPage: "cutscene" } });
          currentApi = renderCutscene({ ...context, render });
        } else {
          currentApi = renderFinal({ ...context, render });
        }
      } else {
        context.updateState({ introProfile: { introPage: "cutscene" } });
        currentApi = renderCutscene({ ...context, render });
      }
    }

    render();
    return {
      leave() {
        if (currentApi && typeof currentApi.leave === "function") currentApi.leave();
      },
    };
  },
};

