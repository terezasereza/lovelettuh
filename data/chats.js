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
    // {favoriteMovie} is replaced with the movie picked during profile creation.
    script: {
      start: "becky-start",
      nodes: {
        "becky-start": {
          messages: [
            { senderId: "becky", text: "hi, im Becky!:)" },
            { senderId: "becky", text: "I also like {favoriteMovie}! Haha :D" },
          ],
          choices: [
            {
              id: "becky-start-a",
              text: "Oh, I just didn't know what to choose really.",
              next: "becky-up-to",
            },
            {
              id: "becky-start-b",
              text: "It's the greatest movie of all times.",
              next: "becky-up-to",
            },
          ],
        },
        "becky-up-to": {
          messages: [
            { senderId: "becky", text: "haha, sweet." },
            { senderId: "becky", text: "what are you up to?" },
          ],
          choices: [
            {
              id: "becky-up-to-a",
              text: "I'm just sitting at some bar… I just had a horrible date. I'm free now though :)",
              next: "becky-branch-date",
            },
            {
              id: "becky-up-to-b",
              text: "Just sitting at some bar. Alone.",
              next: "becky-branch-alone",
            },
            {
              id: "becky-up-to-c",
              text: "Trying to forget my previous date with a big glass of wine.",
              next: "becky-branch-wine",
            },
          ],
        },
        "becky-branch-date": {
          messages: [
            { senderId: "becky", text: "oh wow! Glad you're available again ;)" },
            { senderId: "becky", text: "D'you wanna meet some time tonight?" },
          ],
          choices: [
            { id: "becky-date-a", text: "Sure! Where at?", next: "becky-plan" },
            {
              id: "becky-date-b",
              text: "That's spontaneous but I don't mind.",
              next: "becky-plan",
            },
            { id: "becky-date-c", text: "ok", next: "becky-plan" },
          ],
        },
        "becky-branch-alone": {
          messages: [
            { senderId: "becky", text: "hey i like places with good atmosphere!" },
            { senderId: "becky", text: "D'you wanna meet some time tonight?" },
          ],
          choices: [
            { id: "becky-alone-a", text: "Sure! Where at?", next: "becky-plan" },
            {
              id: "becky-alone-b",
              text: "That's spontaneous but I don't mind.",
              next: "becky-plan",
            },
            { id: "becky-alone-c", text: "ok", next: "becky-plan" },
          ],
        },
        "becky-branch-wine": {
          messages: [
            { senderId: "becky", text: "oh whoa, I'm all ears haha" },
            { senderId: "becky", text: "D'you wanna meet some time tonight?" },
          ],
          choices: [
            { id: "becky-wine-a", text: "Sure! Where at?", next: "becky-plan" },
            {
              id: "becky-wine-b",
              text: "That's spontaneous but I don't mind.",
              next: "becky-plan",
            },
            { id: "becky-wine-c", text: "ok", next: "becky-plan" },
          ],
        },
        "becky-plan": {
          messages: [
            { senderId: "becky", text: "Awesome!" },
            {
              senderId: "becky",
              key: "becky-address-hint",
              text: "I have one place in mind, let me find the address",
            },
            {
              senderId: "becky",
              text: "Soo, this place is a nice queer bar that I love, they serve cocktails and have good music!",
            },
            { senderId: "becky", text: "I'm sitting there actually" },
            {
              senderId: "becky",
              id: "becky-date",
              key: "becky-date",
              text: "it's Oudegracht 47, caffe Kalff",
            },
          ],
          // This node triggers Flood 2 (the date message shatters).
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
          messages: [{ senderId: "man1", text: "hey gurl, let me take you surfing" }],
          choices: [
            { id: "m1-a", text: "hi, oh that actually sounds fun!", next: "m1-2" },
            { id: "m1-b", text: "not interested", next: "m1-2" },
          ],
        },
        "m1-2": {
          messages: [{ senderId: "man1", text: "i'll teach you how to ride my stick ;)" }],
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
  {
    id: "man8-chat",
    withUserId: "man8",
    script: {
      start: "m8-1",
      nodes: {
        "m8-1": {
          messages: [{ senderId: "man8", text: "you're gorgeous" }],
          choices: [
            { id: "m8-a", text: "who is this?", next: "m8-2" },
            { id: "m8-b", text: "thanks?", next: "m8-2" },
          ],
        },
        "m8-2": {
          messages: [{ senderId: "man8", text: "send pics?" }],
        },
      },
    },
  },
  {
    id: "man9-chat",
    withUserId: "man9",
    script: {
      start: "m9-1",
      nodes: {
        "m9-1": {
          messages: [{ senderId: "man9", text: "hey sexy" }],
          choices: [
            { id: "m9-a", text: "do i know you?", next: "m9-2" },
            { id: "m9-b", text: "not interested", next: "m9-2" },
          ],
        },
        "m9-2": {
          messages: [{ senderId: "man9", text: "your loss" }],
        },
      },
    },
  },
];
