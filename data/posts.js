// Feed posts, authored newest first. A profile shows the posts whose authorId
// matches. Image paths come from assets.js so graphics stay swappable.

import { assets } from "./assets.js";

export const posts = [
  {
    id: "olivia-changed-pfp",
    authorId: "olivia",
    caption: "Olivia Bagley has just changed their profile image.",
    image: assets.oliviaPfp,
    likes: 2,
    comments: [
      { id: "c4", authorId: "becky", text: "SICKKK!!" },
    ],
  },
];
