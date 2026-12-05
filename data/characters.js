// Characters are defined once here and referenced by id everywhere else.
// Cover, bio, about and friends are all optional: the profile screen renders
// only what is present.

import { assets } from "./assets.js";

export const characters = {
  olivia: {
    name: "Olivia Bagley",
    avatar: assets.oliviaPfp,
    cover: assets.oliviaCover,
    online: true,
    bio: "lorem ipsum blablabla",
    about: {
      livesIn: "Brno",
      works: "student",
      relationship: "It's complicated",
    },
    friends: ["ari", "leo", "noor", "jules", "sam"],
  },
  ari: {
    name: "Ari.Skinnyglam",
    avatar: assets.ariPfp,
    cover: assets.ariCover,
    online: false,
    bio: "swag.",
    about: {
      livesIn: "Brno",
      from: "New Zealand",
      works: "Your mom",
      studied: "Z� Vedlej��",
      relationship: "Single but ready to mingle:3",
    },
    friends: ["olivia", "leo", "noor", "jules", "sam", "priya", "tom", "elena"],
  },
  leo: {
    name: "Leo Bartholomew-Langworth",
    avatar: assets.leoPfp,
    // No cover on purpose: the profile should draw a fallback banner.
    online: false,
    bio: "i am a boring man thats not relevant to this story",
    about: { relationship: "single" },
    // Self-link and unknown id are here to check that the UI skips them.
    friends: ["leo", "olivia", "ghost-user"],
  },
  noor: {
    name: "Lig Ma",
    avatar: assets.noorPfp,
    cover: assets.defaultCover,
    online: true,
    friends: [],
  },
  jules: {
    name: "Jules",
    // No avatar on purpose: the profile should draw an initials fallback.
    cover: assets.defaultCover,
    about: {},
    friends: ["olivia"],
  },
  sam: {
    name: "Samantha-Rose Fitzgerald-Okafor",
    cover: assets.defaultCover,
    about: { from: "Glasgow" },
    friends: ["olivia", "ari"],
  },
  priya: { name: "Priya" },
  tom: { name: "Tom", online: true },
  elena: { name: "Elena" },
  queernews: {
    name: "queer.news",
    avatar: assets.queerNewsPfp,
    cover: assets.queerNewsCover,
    about: {},
    friends: [],
  },
  kikichi: {
    name: "kikichi.official",
    avatar: assets.kikichiPfp,
    cover: assets.kikichiCover,
    about: {},
    friends: [],
  },
};
