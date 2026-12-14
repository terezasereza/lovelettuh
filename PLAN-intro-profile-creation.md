# PLAN: Intro scene and profile creation

Goal: replace the current placeholder intro (text + "Continue" button) with the
real opening of the game:
1. A text-only description of the cutscene (the cutscene itself comes later).
2. The profile creation flow of the dating app ("Wanna (find) love").
3. A final screen whose button starts Flood 1 (see PLAN-flood-integration.md).

Read NOTES.md first. Work one stage at a time. After each stage: test on a real
phone, commit in Git, then start a new chat for the next stage.
All texts and options live in `data/`, never hardcoded in screen code.
Graphics are placeholders for now (see the Graphics section in NOTES.md).

## Visual consistency (important)
Even as placeholders/prototypes, every new screen in this plan must look like
it belongs to the same app as the existing Chats tab. Before building any
screen, look at how the Chats tab is styled and reuse it:
- Reuse the same colors, fonts, font sizes, spacing, corner radii, borders and
  shadows. Use the existing CSS variables/stylesheet. If a needed value doesn't
  exist yet as a variable, add it there instead of hardcoding it in the new
  screen.
- Reuse existing components where they exist (buttons, headers, input fields,
  avatars, chat bubbles). Don't create a second version of a component that
  already exists. If an existing component needs a small change, change the
  shared one.
- Build new reusable pieces (choice buttons, selectable picture tiles, progress
  indicator, age picker) so that they follow the same visual language and can
  be reused in later screens and minigames.
- Placeholder graphics should use the same style language as the rest of the
  app (same pixel/edge style, same color palette), not default browser looks
  (no plain default buttons, inputs or selects).
- The same rule applies to the cutscene text screen and the logo screen.
- When the user later replaces the placeholders with custom art, changing the
  shared styles/assets should update all screens at once.

## Flow overview
Cutscene text -> Logo/welcome -> Page 1 (basics) -> Page 2 (favorites) ->
Page 3 (pictures) -> Final screen -> `runEvent("flood1")`

## Screen contents

### A. Cutscene text screen (placeholder for the future cutscene)
Plain text, shown as a short sequence of lines/paragraphs with a "Continue"
button at the end:
- Alice walks into the bar in a nice dress and sits down at the bar table.
- She looks around and sees a lot of couples. She sighs.
- Then she notices a QR code near the bar. It says: "wanna (find) love?"
She scans it. (-> Continue)

### B. Logo/welcome screen
- Placeholder logo: the app name "wanna (find) love" as styled text.
- Tagline: "Everyone can find their love here!!"
- A "Create profile" button.

### C. Page 1: the basics
- **Name:** text input (placeholder "type username"). Required, trimmed,
  max length (e.g. 20 characters).
- **Age:** a picker/selector ("choose age"). Allowed range 18-99, with a
  sensible starting value. Required.
- **Gender:** "Female", already selected and locked (can't be changed).
- **Sexuality:** "Bisexual", already selected and locked.
- "Next" is disabled until name and age are filled in.

### D. Page 2: favorites
- **Favorite movie** (choose one): Alvin and the Chipmunks / Lord of the Rings /
  Crazy Stupid Love
- **Favorite music** (choose one): Pop / House / Rap / Rock / Classical
- **"If you could be a Christmas ornament, what ornament would you be?"**
  free text input, required, max length (e.g. 40 characters).
- "Next" is disabled until all three are answered.

### E. Page 3: choosing pictures
- 6 pictures of Alice shown in a grid. These are real images that already
  exist in the project folder `assets/alice-photos/`: `alice1.png` ...
  `alice6.png`, in the same order as the list below. Use them as they are.
  1. Duck face / peace sign, silly picture (with friends)
  2. Classy, drinking wine (candid)
  3. On the beach in a bikini
  4. Blacked out drunk at a party with friends
  5. Picture with a cut-out face / from the back
  6. Performatively reading a book / playing an instrument
- For now the player only chooses **2 pictures** for the profile. Choosing the
  profile picture is skipped (a later addition). The instruction reads e.g.
  "Choose 2 pictures for your profile". Chosen pictures show a clear marker
  (for example a check mark with the order number 1 / 2). Tapping a chosen
  picture again deselects it, so the player can change their mind. Selecting a
  third picture is not possible until one is deselected.
- The profile picture (avatar in chats, headers, etc.) is NOT chosen by the
  player. It is a fixed value in `data/`. As a placeholder, use the same
  placeholder profile picture that the men currently use (reuse the existing
  one, don't create a new one). Easy to replace with a real avatar later.
- "Next" is disabled until exactly 2 pictures are chosen.

### F. Final screen
- Text: "Your profile looks amazing, babe"
- Button: "Start chatting now". It marks the intro as done in the state and
  calls `runEvent("flood1")`.

## Data and state
- `data/intro.js`: the cutscene lines, the app name and tagline, the options
  for movie and music, the 6 picture entries (id, image path, label/caption),
  the age range and the text limits.
- State saves the player's answers: `username`, `age`, `gender: "female"`,
  `sexuality: "bisexual"`, `movie`, `music`, `ornament`, `chosenPictures`
  (2 picture ids, in the order the player chose them), and `introPage`
  (current page). The fixed avatar is stored in `data/`, not in the state.
- Saved in localStorage, so a reload in the middle of the flow resumes on the
  same page with the answers still filled in.
- Alice's own profile (see ASSIGNMENT-profile-revamp.md) reads these values:
  name (from `username`), age, gender, and the photo carousel (the 2 chosen
  pictures in the order they were chosen). The avatar is the fixed one from
  `data/`. Other fields (sexuality, movie, music, ornament)
  are saved for later use and not shown yet.

## Stages

### Stage 1: Data and state
Create `data/intro.js` with all texts/options above, and add the answer fields
to the central state with save/load. No UI.
Test: set values from the browser console, reload, values are still there.

### Stage 2: Cutscene text screen
Replace the current placeholder with screen A. Lines appear one after another
(tap or a short delay), then the "Continue" button leads to the logo screen.
Test: reading flow works on phone, text is readable, nothing breaks on reload.

### Stage 3: Profile creation shell
Logo/welcome screen (B), then a reusable layout for pages 1-3: title, content
area, "Back" and "Next" buttons, a small progress indicator (page 1 of 3).
Back returns to the previous page with the answers kept. "Next" disabled state
is supported. Pages are empty for now.
Test: moving back and forth between the pages keeps the layout stable, and the
shell looks visually consistent with the Chats tab (fonts, colors, buttons,
spacing). Compare them side by side on the phone.

### Stage 4: Page 1
Name input, age selector, locked gender and sexuality, validation as above,
answers saved to state.
Test: the keyboard on iOS and Android doesn't cover the input or break the
layout (`100dvh`); empty or whitespace-only names are rejected; very long
input is limited.

### Stage 5: Page 2
Movie and music choices (single choice, clear selected state), the ornament
text input, validation, answers saved.
Test: changing an answer works; reload keeps the answers; the keyboard doesn't
push the buttons off-screen.

### Stage 6: Page 3
The 6-picture grid using the real images from `assets/alice-photos/`, the
selection of exactly 2 pictures, markers with the order number, deselecting,
validation, answers saved.
Test: all combinations work (choose, deselect, swap one); only 2 can be
selected; the grid fits small phone screens; the images load quickly (if the
PNG files are large, tell the user instead of silently changing them).

### Stage 7: Final screen and start
Final screen F. The button marks the intro done and calls
`runEvent("flood1")`. Remove the old "Continue" placeholder completely.
Test: full run from the cutscene to the flood on a phone; a reload on the final
screen stays there; a reload after the button press does not repeat the intro.

### Stage 8: Connect to Alice's profile
Alice's own profile shows the data from the answers (name, age, gender, the 2
chosen pictures in the carousel). If the profile revamp isn't built yet, only
make sure the answers are available in the state and skip this stage.
Test: change the answers (clear the saved state, run through again with
different choices), and Alice's profile changes accordingly.

### Stage 9: Edge cases
- Scanning the intro QR again after the intro was done (default: replay from
  the start and overwrite the answers, without breaking the rest of the state)
- Browser back button inside the creation flow
- Very small screens and desktop
- Placeholder shown for missing picture files

## Out of scope for now
- Choosing the profile picture (the avatar is fixed for now)
- The real cutscene (animation, art, sound)
- Final graphics and the real logo
- Using the movie, music and ornament answers in the story (they are saved
  for later use)
- Account features of any kind (no real sign-up, no passwords)

## Open questions for the user (with defaults)
1. The screenplay says "Everyone can find their love here1!!". I read the "1"
   as a typo and used "here!!". Right?
2. The player types a username while the main character is called Alice. What
   should happen to the name? (default: the typed username is shown on Alice's
   profile and in the app, the narration still says Alice)
3. Should the movie/music/ornament answers show up on Alice's profile (for
   example in "About me")? (default: no, only saved for later)
4. Should the player be allowed to go back from the final screen to change
   things? (default: no, the final screen is the point of no return)
5. Age: any limit besides 18-99, or a fixed starting age like 27?
   (default: starts at 25)
6. Fixed avatar for Alice until profile picture choosing is added: decided,
   it uses the same placeholder picture as the men. Replace it with a real
   avatar later by changing one value in `data/`.
