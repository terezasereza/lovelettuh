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
    photos: assets.leoPhotos,
  },

  // Men for the remaining profile pictures in assets/pfps/.
  man1: {
    name: "Ben",
    age: 24,
    sex: "Man",
    location: "Barcelona",
    distanceMiles: 4.6,
    occupation: { type: "work", text: "Surf Instructor" },
    about: "life's a beach",
    avatar: assets.man1Pfp,
    photos: assets.man1Photos,
  },
  man2: {
    name: "Peter",
    age: 22,
    sex: "Man",
    location: "Amsterdam",
    distanceMiles: 1.8,
    occupation: { type: "study", text: "Computer Science" },
    about: "your friendly neighborhood guy",
    avatar: assets.man2Pfp,
    photos: assets.man2Photos,
  },
  man3: {
    name: "Chad",
    age: 29,
    sex: "Man",
    location: "Rotterdam",
    distanceMiles: 6.2,
    occupation: { type: "work", text: "Personal Trainer" },
    about: "do you even lift",
    avatar: assets.man3Pfp,
    photos: assets.man3Photos,
  },
  man4: {
    name: "Marcus",
    age: 27,
    sex: "Man",
    location: "Utrecht",
    distanceMiles: 0.9,
    occupation: { type: "work", text: "Music Producer" },
    about: "always cooking something",
    avatar: assets.man4Pfp,
    photos: assets.man4Photos,
  },
  man5: {
    name: "Toby",
    age: 23,
    sex: "Man",
    location: "Eindhoven",
    distanceMiles: 8.1,
    occupation: { type: "study", text: "Game Design" },
    about: "probably thinking about snacks",
    avatar: assets.man5Pfp,
    photos: assets.man5Photos,
  },
  man6: {
    name: "Kyle",
    age: 26,
    sex: "Man",
    location: "The Hague",
    distanceMiles: 11.4,
    occupation: { type: "work", text: "Night Shift Security" },
    about: "i'm always watching",
    avatar: assets.man6Pfp,
    photos: assets.man6Photos,
  },
  man7: {
    name: "Gary",
    age: 35,
    sex: "Man",
    location: "Antwerp",
    distanceMiles: 15.7,
    occupation: { type: "work", text: "Mechanic" },
    about: "fixes cars, breaks hearts",
    avatar: assets.man7Pfp,
    photos: assets.man7Photos,
  },
  // These two reuse Tom's profile picture for now.
  man8: {
    name: "Dylan",
    age: 28,
    sex: "Man",
    location: "Utrecht",
    distanceMiles: 1.2,
    occupation: { type: "work", text: "Barista" },
    about: "coffee first, questions later",
    avatar: assets.tomPfp,
    photos: assets.tomPhotos,
  },
  man9: {
    name: "Victor",
    age: 32,
    sex: "Man",
    location: "Rotterdam",
    distanceMiles: 7.5,
    occupation: { type: "work", text: "DJ" },
    about: "i only listen to my own mixes",
    avatar: assets.tomPfp,
    photos: assets.tomPhotos,
  },
};
