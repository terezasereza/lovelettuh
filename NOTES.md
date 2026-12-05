# NOTES.md

## Project
Mobile-first web game (also playable on desktop) that makes fun of dating apps.
You play Alice, searching for love on a dating app. It is a physical treasure
hunt: 4 QR codes in total, each opens a different part of the same game.
Language: English. Custom, stylized graphics (not a realistic app copy).

## Story and flow
1. **QR 1: Intro cutscene.** Alice is introduced. She texts with Becky. Every
   time Alice answers, an intrusive message from a random man falls from the
   top of the screen (physics, tilts and tumbles). The player drags/flicks it
   out of the frame. Becky asks Alice out and starts typing the date details
   (date, time, place). The message is visible for a split second, then a flood
   of men's messages fills the whole screen and Becky's message shatters into
   pieces (scripted effect, not real fracture simulation).
2. **Goal:** find the message fragments to learn the date details.
3. **QR 2, 3, 4: one minigame each.** Each QR opens its minigame directly.
   Winning gives one fragment. Order doesn't matter. (Undecided for later:
   whether the minigame should instead start from tapping a photo on the man's
   profile. Build the direct version first, keep the minigame code separate
   from how it is launched, so the launch method can change easily.)
4. **Ending** unlocks when all 3 fragments are collected.

## App structure (what the player can access)
- Chats with men and with Becky. Replies are **multiple choice (1-3 options)**,
  the player never types free text.
- Tapping the profile picture of the person you are chatting with opens that
  person's profile. Profiles are ONLY reachable this way.
- Alice's own profile.
- Minigames are started directly via QR code (see QR section). Starting them
  from a photo on a man's profile is a possible later addition.
- NOT in the app: feed, likes, comments, free text input.

## Graphics
- The user will supply custom graphics for many elements: message bubbles,
  UI elements (buttons, tab icons, frames), profile pictures, backgrounds,
  fragments, minigame art.
- Build every visual element so its graphic can be swapped later without
  touching logic: use simple placeholder shapes/images now, and reference
  images by path from one central place (e.g. `data/assets.js`), never
  hardcode image paths inside screen code.
- Prefer image-based elements (WebP/PNG with transparency, or SVG) over
  CSS-drawn decoration. Use CSS only for layout and simple placeholders.
- Keep sizing in CSS variables / one stylesheet, so graphics of a different
  size or aspect ratio don't break layouts.
- Physics objects (e.g. message bubbles): the physics body can be a simple
  rectangle even when the image has a decorative shape.
- When a graphic is missing, show a clearly visible placeholder, not a broken
  image icon.

## Tech constraints
- Plain HTML + CSS + JavaScript, no build step, no framework.
- Allowed library: **Matter.js** (2D physics) for the falling messages. Keep a
  local copy in `lib/`, don't load it from a CDN. Ask before adding anything else.
- Mobile-first (touch, Pointer Events), also works with mouse on desktop.
- Must work on iOS Safari and Android Chrome. Use `100dvh`; use
  `touch-action: none` on draggable elements.
- Images: WebP, max ~1000px on the long side.
- Hosting: static files (GitHub Pages / Netlify).

## QR codes and progress
- Single game, single site. Each QR opens the same site at a different
  address (e.g. `index.html#/intro`, `index.html#/minigame/1`,
  `index.html#/minigame/2`, `index.html#/minigame/3`).
- Progress is saved in localStorage: intro done, which fragments are found.
  Because progress lives in the browser, players must keep using the same
  browser on the same phone.
- A scanned QR must behave sensibly in every order and when scanned twice
  (e.g. minigame already won -> show that fragment as already collected).

## Structure rules
- `core/`: app shell, navigation, state, chat engine, physics helpers.
- `data/`: all content as data: characters (name, pfp, profile info),
  chat scripts (messages + choices), fragment info. No story text in screen code.
- `minigames/`: one file per minigame.
- `assets/`: graphics.
- Characters are defined once in `data/` and referenced by id everywhere.
- Game state lives in one central state object.
- Keep files small. Don't rewrite files that weren't part of the request.

## Chat scripts (data format idea)
Each chat is a list of nodes: a message from the other person, then optionally
1-3 choices for Alice; each choice points to the next node. Chats are
data-driven so adding a new man means adding data, not code.

## Working rules for the AI agent
- One change per request. Don't refactor unrelated code.
- After each change, briefly explain what changed and why (the user is
  learning and is new to HTML/CSS/JS).
- If something is ambiguous, ask before building.
- Don't add libraries without asking.
- Tell the user how to test each change on a phone.
- `archive/` contains an abandoned earlier concept. Ignore it.

## Current status
- [x] App shell with tab navigation (from the earlier concept, reusable)
- [x] Physics prototype: falling messages, drag and flick away
- [x] Chat engine with multiple-choice replies (demo chat; old transcript chats keep the old composer for now)
- [ ] Intro cutscene
- [ ] Profiles (own + others, via chat)
- [ ] Fragment system + QR routing
- [ ] 3 minigames
- [ ] Ending
