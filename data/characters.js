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
    friends: ["tom", "becky"],
  },
  tom: {
    name: "Tom",
    online: true,
  },
  becky: {
    name: "Becky",
      avatar: assets.beckypfp,
    cover: assets.ariCover,
    online: false,
  },
};
