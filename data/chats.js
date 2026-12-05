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
    id: "ari-chat",
    withUserId: "ari",
    // Entries with only an id + date are date dividers, not messages.
    // The transcript has dates but no per-message times, so times are omitted.
    messages: [
      { id: "a-date-08", date: "08.12.2018" },
      { id: "a1", senderId: "ari", text: "hey, wanna hop on a call?" },
      { id: "a2", senderId: "ari", text: "i shud be free till 5!" },
      { id: "a3", senderId: "olivia", text: "sure! gimme a minute" },

      { id: "a-date-15", date: "15.12.2018" },
      { id: "a4", senderId: "ari", text: "LOL he's just like me fr." },
      { id: "a5", senderId: "olivia", text: "frrr" },
      { id: "a6", senderId: "ari", text: "you doing anything during new years?" },
      { id: "a7", senderId: "olivia", text: "maybe something with family" },
      { id: "a8", senderId: "ari", text: "eeyy" },
      { id: "a9", senderId: "ari", text: "I wish I could come" },
      { id: "a10", senderId: "ari", text: "So we could celebrate together some time <33" },
      { id: "a11", senderId: "olivia", text: ":(" },
      { id: "a12", senderId: "ari", text: "Gonna make it my new year wish so we finally live together!!" },
      { id: "a13", senderId: "olivia", text: "awhhh STAP !!" },
      { id: "a14", senderId: "olivia", text: "im gonna make a wish so you become tiny and I carry you in my pocket everywhere" },
      { id: "a15", senderId: "ari", text: "LOL says the tiny you" },
      { id: "a16", senderId: "olivia", text: "-_- mmywah" },
      { id: "a17", senderId: "ari", text: ":(" },
      { id: "a18", senderId: "ari", text: "internet hug" },
      { id: "a19", senderId: "olivia", text: "dodges internet hug and passionately kisses instead" },
      { id: "a20", senderId: "ari", text: "LOL stfuuuu xD" },
      { id: "a21", senderId: "olivia", text: ":]" },

      { id: "a-date-19", date: "19.12.2018" },
      { id: "a22", senderId: "ari", text: "SHELLY GIRL YOU KNOW WHAT HAPPENED" },
      { id: "a23", senderId: "ari", text: "MY PARENTS GOT ME A TICKET!!" },

      { id: "a-date-20", date: "20.12.2018" },
      { id: "a24", senderId: "ari", text: "For Kikichi girl!" },
      { id: "a25", senderId: "ari", text: "heyooo" },

      { id: "a-date-25", date: "25.12.2018" },
      { id: "a26", senderId: "ari", text: "u thereee??" },
      { id: "a27", senderId: "ari", text: "Im worried" },
      { id: "a28", senderId: "ari", text: "Merry Xmas btw" },

      { id: "a-date-31", date: "31.12.2018" },
      { id: "a29", senderId: "ari", text: "I am pissed that you're leaving me on a new year like this. What;s your problem with just checking in?? I see you're online. Leaving me without any explanation is just low." },
      { id: "a30", senderId: "ari", text: "Happy new year. Hope I can get a text from you sometime soon. I don't understand what have I done :(" },
      { id: "a31", senderId: "ari", text: "Please just tell me where you are." },
    ],
    // The blanks become a mechanic later. Only their ids matter for now.
    draft: {
      id: "d1",
      segments: [
        { text: "I never told you that I " },
        { blank: "b1" },
        { text: " every time we " },
        { blank: "b2" },
        { text: "." },
      ],
    },
  },
  {
    id: "leo-chat",
    withUserId: "leo",
    messages: [
      { id: "l1", senderId: "olivia", text: "Are we okay?", time: "Wed 22:11" },
      { id: "l2", senderId: "leo", text: "Yeah. Of course.", time: "Wed 22:14" },
      { id: "l3", senderId: "olivia", text: "You left me on read for six hours.", time: "Wed 22:15" },
      { id: "l4", senderId: "leo", text: "I was thinking about what to say.", time: "Wed 22:17" },
      { id: "l5", senderId: "olivia", text: "That long?", time: "Wed 22:18" },
      { id: "l6", senderId: "leo", text: "I keep writing things and deleting them.", time: "Wed 22:20" },
      { id: "l7", senderId: "olivia", text: "Then write something small.", time: "Wed 22:21" },
      { id: "l8", senderId: "leo", text: "Okay.", time: "Wed 22:23" },
    ],
  },
  {
    id: "noor-chat",
    withUserId: "noor",
    messages: [
      { id: "n1", senderId: "noor", text: "Hey, is this olivia from the book club?", time: "Fri 09:31" },
      { id: "n2", senderId: "olivia", text: "It is. Sorry, I lost my phone for a week.", time: "Fri 09:36" },
      { id: "n3", senderId: "noor", text: "No worries. We're doing Sunday again?", time: "Fri 09:38" },
      { id: "n4", senderId: "olivia", text: "I think so.", time: "Fri 09:40" },
      { id: "n5", senderId: "noor", text: "Cool. I'll send the address.", time: "Fri 09:41" },
    ],
  },
];
