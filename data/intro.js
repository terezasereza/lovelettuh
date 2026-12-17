// Intro/profile-creation content. Screen code reads from here; no story text
// or option lists are hardcoded in UI files.
export const introContent = {
  appName: "wanna (find) love",
  tagline: "Everyone can find their love here!!",

  // Screen A: intro cutscene frames, played in filename order.
  cutscene: {
    // How long each frame stays on screen before advancing (milliseconds).
    frameDurationMs: 2000,
    frames: [
      "assets/intro-cutscene/intro-f1.png",
      "assets/intro-cutscene/intro-f2.png",
      "assets/intro-cutscene/intro-f3.png",
      "assets/intro-cutscene/intro-f4.png",
      "assets/intro-cutscene/intro-f5.png",
      "assets/intro-cutscene/intro-f6.png",
      "assets/intro-cutscene/intro-f7.png",
      "assets/intro-cutscene/intro-f8.png",
      "assets/intro-cutscene/intro-f9.png",
      "assets/intro-cutscene/intro-f10.png",
    ],
  },

  // Screen C
  name: {
    label: "Name",
    placeholder: "type username",
    maxLength: 20,
  },
  age: {
    label: "Age",
    min: 18,
    max: 99,
    defaultValue: 25,
  },
  gender: {
    label: "Gender",
    value: "female",
    display: "Female",
    locked: true,
    lockedHelp: "This can't be changed.",
  },
  sexuality: {
    label: "Sexuality",
    value: "bisexual",
    display: "Bisexual",
    locked: true,
    lockedHelp: "This can't be changed.",
  },

  // Screen D
  movie: {
    label: "Favorite movie",
    options: [
      { id: "alvin", label: "Alvin and the Chipmunks" },
      { id: "lotr", label: "Lord of the Rings" },
      { id: "crazy-stupid-love", label: "Crazy Stupid Love" },
    ],
  },
  music: {
    label: "Favorite music",
    options: [
      { id: "pop", label: "Pop" },
      { id: "house", label: "House" },
      { id: "rap", label: "Rap" },
      { id: "rock", label: "Rock" },
      { id: "classical", label: "Classical" },
    ],
  },
  ornament: {
    label: "Christmas ornament",
    prompt: "If you could be a Christmas ornament, what ornament would you be?",
    maxLength: 40,
  },

  // Screen E: real images that already exist in assets/alice-photos/.
  // The player picks exactly this many for the profile.
  picturePickCount: 3,
  pictures: [
    {
      id: "alice1",
      src: "assets/alice-photos/alice1.png",
      label: "Duck face / peace sign, silly picture (with friends)",
    },
    {
      id: "alice2",
      src: "assets/alice-photos/alice2.png",
      label: "Classy, drinking wine (candid)",
    },
    {
      id: "alice3",
      src: "assets/alice-photos/alice3.png",
      label: "On the beach in a bikini",
    },
    {
      id: "alice4",
      src: "assets/alice-photos/alice4.png",
      label: "Blacked out drunk at a party with friends",
    },
    {
      id: "alice5",
      src: "assets/alice-photos/alice5.png",
      label: "Picture with a cut-out face / from the back",
    },
    {
      id: "alice6",
      src: "assets/alice-photos/alice6.png",
      label: "Performatively reading a book / playing an instrument",
    },
  ],

  // Screen F
  finalText: "Your profile looks amazing, babe",
  finalButton: "Start chatting now",

  // Fixed avatar for Alice (not player-chosen). Reuses the same placeholder
  // picture the men currently use. Change this one value to swap it later.
  fixedAvatar: "assets/manpfp.png",
};

