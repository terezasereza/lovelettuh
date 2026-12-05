// The story assembles all content from the data folder. Screens import this
// and look characters up by id; they never contain story text themselves.

import { characters } from "./characters.js";
import { posts } from "./posts.js";
import { conversations } from "./chats.js";

export const story = {
  id: "cheatcode",
  currentUserId: "olivia",
  users: characters,
  posts,
  conversations,
};
