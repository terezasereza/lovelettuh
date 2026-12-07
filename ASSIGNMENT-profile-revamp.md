# ASSIGNMENT: Profile page (simplified Tinder style)

Read NOTES.md first. Ignore everything in `archive/`. This assignment replaces
any earlier profile idea (cover photo, friends list, posts, About sub-sections).
If older profile code exists, remove it or rebuild it as described here.

## Goal
One reusable profile screen, styled like a simplified Tinder profile. It is used
for Alice's own profile and for every other character's profile. All content
comes from the data files, nothing is hardcoded in the screen code.

## Layout (top to bottom)
1. **Photo carousel** (large, takes up the top part of the screen)
2. **Basic info block**
3. **About me block**

That is all. No cover photo, no friends, no posts, no likes, no comments.

## 1. Photo carousel
- The person's photos, one visible at a time, swipeable left/right.
- Swiping works with touch and with mouse drag (Pointer Events). On desktop,
  also allow left/right arrow keys and clickable left/right edge zones.
- Small segmented progress indicator at the top of the carousel (one segment
  per photo, the current one highlighted), like Tinder.
- The carousel has a real **end**: swiping past the last photo (or before the
  first) does not loop. The photo gives a small elastic "bounce" and stays.
- Only one photo: no indicator, no swiping needed.
- No photos in the data: show a visible placeholder graphic.
- Swiping horizontally must not scroll the page sideways; vertical scrolling of
  the page must still work (`touch-action: pan-y` on the carousel).
- Photos fill the carousel area without distortion (crop, don't stretch).

## 2. Basic info block
Shown directly below the photos. Contents:
- **Name and age**, e.g. "Alice, 27"
- **Sex/gender**
- **Occupation:** either a job or a study, e.g. "Studies Psychology" or
  "Works as Graphic Designer". Configurable which one it is.
- **Location:** the place, e.g. "Brno"
- **Distance in miles** from the viewer, e.g. "3 miles away". If the distance
  is under 1 mile, show "Less than a mile away". On Alice's own profile, the
  distance is set to under 1 mile in the data.

Each line only appears if the data has a value for it. Missing fields are
skipped without leaving gaps.

## 3. About me block
- A heading "About me" and a free text paragraph from the data.
- Hidden completely if the person has no about text.
- Long text wraps; the whole page scrolls if it is too long for the screen.

## Data (configurable)
In the characters file in `data/`, each character gets these optional fields
(example):

```
alice: {
  name: "Alice",
  age: 27,
  sex: "Woman",
  location: "Brno",
  distanceMiles: 0.3,
  occupation: { type: "study", text: "Psychology" },
  about: "Looking for something real. Bad at small talk.",
  photos: ["assets/alice-1.webp", "assets/alice-2.webp"]
}
```

- `occupation.type` is `"study"` or `"work"` and decides the wording
  ("Studies ..." / "Works as ...").
- Photo paths and graphics go through the central assets mechanism described in
  NOTES.md (placeholder shown when a file is missing).
- Changing a character's data must change their profile everywhere with no
  code changes.
- Create profile data for 4 test characters: Alice (own), and 3 others, with
  different photo counts (1, 2, 5), one without about text, and one without
  occupation.

## How the profile is opened
- Alice's own profile: through the existing tab/button for "my profile".
- Other characters' profiles: ONLY by tapping the profile picture of the
  person in an open chat (the chat header). Do not add any other way in.
- Opening a profile from a chat has a back button that returns to that same
  chat, with the conversation as it was.

## Steps (do one at a time, test on a phone, commit after each)
1. Data: add the fields and the 4 test characters. No UI.
2. Profile screen with the basic info + about me blocks (one static photo).
3. Photo carousel: swipe, segmented indicator, hard ends with bounce.
4. Wire up opening: own profile via tab, other profiles via chat header
   picture, back button returns to the chat.
5. Edge cases: missing fields, one photo, no photos, very long about text,
   very long names.

## Acceptance checklist
- [ ] Looks right on a phone and works on desktop
- [ ] Swiping through all photos works, and it stops at both ends
- [ ] Vertical scrolling still works while touching the carousel
- [ ] Changing the data file changes the profile, nothing else needed
- [ ] Profiles of others can only be reached through a chat
- [ ] Back button returns to the same chat
- [ ] Missing data never leaves empty boxes, labels or broken images

## Out of scope
- Liking/swiping away profiles, matching, filters, settings
- Editing profiles
- Zooming into photos
- Final graphics (use placeholders, the user will provide custom art)
