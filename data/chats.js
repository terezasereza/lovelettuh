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
];
