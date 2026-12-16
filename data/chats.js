// Chat scripts and transcripts. This is authored data: the player never edits
// it. Replies the player sends are kept in the central state instead.
//
// Scripted chats use the format described in NOTES.md:
//   script: {
//     start: "node-id",
//     nodes: {
//       "node-id": {
//         messages: [{ senderId: "character-id", text: "..." }],
//         choices: [{ id: "choice-id", text: "...", next: "next-node-id" }],
//       },
//     },
//   }
//
// Each node shows one or more messages, then optionally 1-3 choices. A choice
// points to the next node. `next: null` ends the chat.

export const conversations = [
  {
    // Scripted chat: every node shows Tom's messages, then 1-3 replies for
    // the player. A reply points to the next node; next: null ends the chat.
    id: "tom-chat",
    withUserId: "tom",
    script: {
      start: "t1",
      nodes: {
        t1: {
          messages: [
            { senderId: "tom", text: "hey :) you're really pretty" },
            { senderId: "tom", text: "what are you doing tonight" },
          ],
          choices: [
            { id: "t1-a", text: "thanks! probably staying in", next: "t2" },
            { id: "t1-b", text: "who is this?", next: "t3" },
          ],
        },
        t2: {
          messages: [{ senderId: "tom", text: "staying in alone? that's a crime" }],
          choices: [
            { id: "t2-a", text: "not alone, my cat is here", next: "t4" },
            { id: "t2-b", text: "i like my own company", next: "t4" },
          ],
        },
        t3: {
          messages: [{ senderId: "tom", text: "Tom?? from the dating app?? hello" }],
          choices: [
            { id: "t3-a", text: "oh right. hi", next: "t4" },
            { id: "t3-b", text: "still not ringing a bell", next: "t5" },
          ],
        },
        t4: {
          messages: [
            { senderId: "tom", text: "ok but if you're bored i could come over and make you a drink" },
          ],
          choices: [
            { id: "t4-a", text: "i'm good, thanks", next: "t6" },
            { id: "t4-b", text: "i don't drink with strangers", next: "t5" },
          ],
        },
        t5: {
          messages: [{ senderId: "tom", text: "your loss. you're missing out" }],
          choices: [
            { id: "t5-a", text: "i'll survive", next: "t6" },
          ],
        },
        t6: {
          messages: [{ senderId: "tom", text: "fine. goodnight." }],
        },
      },
    },
  },
  {
    id: "becky-chat",
    withUserId: "becky",
    script: {
      start: "b1",
      nodes: {
        b1: {
          messages: [
            { senderId: "becky", text: "hey girl!! are you free this weekend?" },
          ],
          choices: [
            { id: "b1-a", text: "maybe, what's up?", next: "b2" },
            { id: "b1-b", text: "i think so!", next: "b2" },
          ],
        },
        b2: {
          messages: [
            { senderId: "becky", text: "we should go out, just us two" },
            { senderId: "becky", text: "i think you are very cute" },
          ],
          choices: [
            { id: "b2-a", text: "oh, i think youre very cute as well!!;)", next: "b3" },
            { id: "b2-b", text: "yes please, i need that", next: "b3" },
          ],
        },
        b3: {
          messages: [
            { senderId: "becky", text: "okay so Saturday night?" },
          ],
          choices: [
            { id: "b3-a", text: "Saturday works", next: "b4" },
            { id: "b3-b", text: "can we do Sunday?", next: "b4" },
          ],
        },
        b4: {
          messages: [
            {
              senderId: "becky",
              id: "becky-date",
              key: "becky-date",
              text: "perfect. Saturday, 7pm, Cafe Kalff <3",
            },
          ],
          // This node triggers Flood 2 (shatter happens in Stage 6).
          event: "flood2",
        },
      },
    },
  },
  {
    // Short dead-end chats for the men in assets/pfps/. Openers are inspired by
    // the flood messages in data/messages.js.
    id: "man1-chat",
    withUserId: "man1",
    script: {
      start: "m1-1",
      nodes: {
        "m1-1": {
          messages: [{ senderId: "man1", text: "hey beautiful" }],
          choices: [
            { id: "m1-a", text: "hi, who is this?", next: "m1-2" },
            { id: "m1-b", text: "not interested", next: "m1-2" },
          ],
        },
        "m1-2": {
          messages: [{ senderId: "man1", text: "you free tonight?" }],
        },
      },
    },
  },
  {
    id: "man2-chat",
    withUserId: "man2",
    script: {
      start: "m2-1",
      nodes: {
        "m2-1": {
          messages: [
            {
              senderId: "man2",
              text: "Hey babe, you got a map? Cos I'm getting lost in your eyes.",
            },
          ],
          choices: [
            { id: "m2-a", text: "that's cheesy", next: "m2-2" },
            { id: "m2-b", text: "haha nice one", next: "m2-2" },
          ],
        },
        "m2-2": {
          messages: [{ senderId: "man2", text: "Wanna hook up?" }],
        },
      },
    },
  },
  {
    id: "man3-chat",
    withUserId: "man3",
    script: {
      start: "m3-1",
      nodes: {
        "m3-1": {
          messages: [{ senderId: "man3", text: "nice ass" }],
          choices: [
            { id: "m3-a", text: "excuse me?", next: "m3-2" },
            { id: "m3-b", text: "not interested", next: "m3-2" },
          ],
        },
        "m3-2": {
          messages: [{ senderId: "man3", text: "your loss" }],
        },
      },
    },
  },
  {
    id: "man4-chat",
    withUserId: "man4",
    script: {
      start: "m4-1",
      nodes: {
        "m4-1": {
          messages: [
            {
              senderId: "man4",
              text: "I know u from my crystal ball, we have three kids",
            },
          ],
          choices: [
            { id: "m4-a", text: "what?", next: "m4-2" },
            { id: "m4-b", text: "who is this?", next: "m4-2" },
          ],
        },
        "m4-2": {
          messages: [{ senderId: "man4", text: "don't ignore me" }],
        },
      },
    },
  },
  {
    id: "man5-chat",
    withUserId: "man5",
    script: {
      start: "m5-1",
      nodes: {
        "m5-1": {
          messages: [{ senderId: "man5", text: "smile more :)" }],
          choices: [
            { id: "m5-a", text: "what?", next: "m5-2" },
            { id: "m5-b", text: "i'm not smiling", next: "m5-2" },
          ],
        },
        "m5-2": {
          messages: [{ senderId: "man5", text: "u up?" }],
        },
      },
    },
  },
  {
    id: "man6-chat",
    withUserId: "man6",
    script: {
      start: "m6-1",
      nodes: {
        "m6-1": {
          messages: [{ senderId: "man6", text: "wyd" }],
          choices: [
            { id: "m6-a", text: "nothing much, you?", next: "m6-2" },
            { id: "m6-b", text: "who is this?", next: "m6-2" },
          ],
        },
        "m6-2": {
          messages: [{ senderId: "man6", text: "don't ignore me" }],
        },
      },
    },
  },
  {
    id: "man7-chat",
    withUserId: "man7",
    script: {
      start: "m7-1",
      nodes: {
        "m7-1": {
          messages: [{ senderId: "man7", text: "you're different" }],
          choices: [
            { id: "m7-a", text: "we've never talked", next: "m7-2" },
            { id: "m7-b", text: "thanks?", next: "m7-2" },
          ],
        },
        "m7-2": {
          messages: [{ senderId: "man7", text: "I never do this but…" }],
        },
      },
    },
  },
];
