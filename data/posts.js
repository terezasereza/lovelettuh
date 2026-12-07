// Feed posts, authored newest first. A profile shows the posts whose authorId
// matches. Image paths come from assets.js so graphics stay swappable.

import { assets } from "./assets.js";

export const posts = [
  {
    id: "alice-changed-pfp",
    authorId: "alice",
    caption: "Alice has just changed her profile image.",
    image: assets.alicePfp,
    likes: 2,
    comments: [
      { id: "c4", authorId: "becky", text: "SICKKK!!" },
    ],
  },
];
