// Characters are defined once here and referenced by id everywhere else.
// Profile fields are optional: the profile screen renders only what is present.
// Photos come from assets.js so every graphic can be swapped in one place.

import { assets } from "./assets.js";

export const characters = {
  // The player. Distance is under one mile on purpose.
  alice: {
    name: "Alice",
    age: 23,
    sex: "Woman",
    location: "Utrecht",
    distanceMiles: 0.3,
    occupation: { type: "study", text: "Psychology" },
    about:
      "man i just love bacon",
    avatar: assets.alicePfp,
    online: true,
    photos: assets.alicePhotos,
  },

  // One photo, and no about text.
  tom: {
    name: "Tom",
    age: 31,
    sex: "Man",
      location: "Brno",
    about: "i am a man",
    distanceMiles: 2.4,
    occupation: { type: "work", text: "Bartender" },
    online: true,
      photos: assets.tomPhotos,
      avatar: assets.tomPfp,
  },

  // Two photos, and no occupation.
  becky: {
    name: "Becky",
    age: 21,
    sex: "Woman",
    location: "Amsterdam",
    distanceMiles: 3.2,
    about: "bacon bacon baconnnn",
    avatar: assets.beckyPfp,
    online: false,
    photos: assets.beckyPhotos,
  },

  // Five photos.
  leo: {
    name: "Leo",
    age: 34,
    sex: "Man",
    location: "Prague",
    distanceMiles: 12,
    occupation: { type: "work", text: "Graphic Designer" },
    about: "blabla",
    avatar: assets.leoPfp,
    online: false,
    photos: assets.leoPhotos,
  },
};
