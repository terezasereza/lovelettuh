// One reusable profile screen: pass a userId and it renders that person.
// All content comes from the characters data; this file only builds the layout.

import { createPhotoCarousel } from "../components/photo-carousel.js";

// Data fields are optional, so treat blank strings as missing everywhere.
function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function displayName(user) {
  const name = text(user.name) || "Unknown";
  const age = Number(user.age);
  const hasAge =
    user.age !== "" &&
    user.age !== null &&
    user.age !== undefined &&
    Number.isFinite(age);

  return hasAge ? `${name}, ${age}` : name;
}

function occupationLabel(occupation) {
  if (!occupation || typeof occupation !== "object") return "";

  const value = text(occupation.text);
  if (!value) return "";

  if (occupation.type === "study") return `Studies ${value}`;
  if (occupation.type === "work") return `Works as ${value}`;
  return value;
}

function distanceLabel(miles) {
  const value = Number(miles);
  if (miles === "" || miles === null || miles === undefined || !Number.isFinite(value) || value < 0) {
    return "";
  }
  if (value < 1) return "Less than a mile away";

  const rounded = Math.round(value * 10) / 10;
  const amount = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return rounded === 1 ? "1 mile away" : `${amount} miles away`;
}

export function createProfileView({
  userId,
  users,
  assetBase = "",
  onBack = null,
}) {
  const user = users[userId] || { name: "Unknown" };

  const view = document.createElement("div");
  view.className = "profile-view";
  view.dataset.profileUser = userId;

  const scroll = document.createElement("div");
  scroll.className = "profile-scroll";

  scroll.append(
    createPhotoCarousel({
      name: text(user.name),
      photos: user.photos,
      assetBase,
    })
  );

  const info = document.createElement("section");
  info.className = "profile-info";

  const name = document.createElement("h2");
  name.className = "profile-name";
  name.textContent = displayName(user);
  info.append(name);

  const facts = [];
  if (text(user.sex)) facts.push(text(user.sex));
  if (text(user.sexuality)) facts.push(text(user.sexuality));

  const occupation = occupationLabel(user.occupation);
  if (occupation) facts.push(occupation);

  if (text(user.location)) facts.push(text(user.location));

  const distance = distanceLabel(user.distanceMiles);
  if (distance) facts.push(distance);

  if (facts.length) {
    const list = document.createElement("ul");
    list.className = "profile-facts";

    for (const fact of facts) {
      const item = document.createElement("li");
      item.textContent = fact;
      list.append(item);
    }

    info.append(list);
  }

  scroll.append(info);

  // Optional favorites (the profile-creation answers for Alice).
  const favorites = Array.isArray(user.favorites)
    ? user.favorites.filter(
        (entry) => entry && text(entry.label) && text(entry.value)
      )
    : [];
  if (favorites.length) {
    const section = document.createElement("section");
    section.className = "profile-favorites";

    const title = document.createElement("h3");
    title.className = "profile-section-title";
    title.textContent = "Favorites";

    const list = document.createElement("ul");
    list.className = "profile-favorites-list";
    for (const entry of favorites) {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.className = "profile-favorite-label";
      label.textContent = `${text(entry.label)}:`;
      const value = document.createElement("span");
      value.textContent = text(entry.value);
      item.append(label, value);
      list.append(item);
    }

    section.append(title, list);
    scroll.append(section);
  }

  // Only render an About block when the character actually has text.
  const aboutText = text(user.about);
  if (aboutText) {
    const about = document.createElement("section");
    about.className = "profile-about";

    const title = document.createElement("h3");
    title.className = "profile-about-title";
    title.textContent = "About me";

    const body = document.createElement("p");
    body.className = "profile-about-text";
    body.textContent = aboutText;

    about.append(title, body);
    scroll.append(about);
  }

  // Profiles opened on top of another one get their own back bar.
  if (onBack) {
    const nav = document.createElement("header");
    nav.className = "profile-nav";

    const back = document.createElement("button");
    back.type = "button";
    back.className = "profile-back";
    back.setAttribute("aria-label", "Back");
    back.textContent = "‹";
    back.addEventListener("click", onBack);

    const navName = document.createElement("span");
    navName.className = "profile-nav-name";
    navName.textContent = text(user.name) || "Unknown";

    nav.append(back, navName);
    view.append(nav);
  }

  view.append(scroll);

  return { element: view, scroll };
}
