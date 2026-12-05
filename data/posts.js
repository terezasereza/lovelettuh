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
      { id: "c4", authorId: "ari", text: "SICKKK!!" },
    ],
  },
  /*{
    id: "left-on-read",
    authorId: "olivia",
    caption: "He left this on read for six hours. I still checked if the little dot was green.",
    image: assets.readReceipt,
    likes: 18,
    comments: [
      { id: "c1", authorId: "ari", text: "Put the phone in another room." },
      { id: "c2", authorId: "leo", text: "A green dot is not a personality." },
    ],
    // Reserved for a later minigame. The feed ignores this field for now.
    interaction: "trash-paper",
  },
  */
  {
    id: "kikichi-concert",
    authorId: "ari",
    caption: "I WAS AT KIKICHI CONCERT TODAY!! That was so insanely awesome, I think I might lose my shit for next 2 weeks or so xp. Don't lose meee people okay??",
    image: assets.kikichiConcert,
    likes: 13,
    comments: [],
  },
  {
    id: "tyler-gay",
    authorId: "queernews",
    caption:
      "Tyler Stan came out as homosexual in his last interview! He's one of us :)! Tyler Stan, the lead singer of 'Two Steps Away', 2017 Grammy nomenee, whose single 'Get out'(2005) is one of the most listened singles of all time recently has opened up about his sexuality on the Cheesy Podcast hosted by queer community. Welcome, Tyler!",
    image: assets.tylerGay,
    likes: 3479,
    comments: [
      {
        id: "c3",
        authorId: "leo",
        text: "i knew it! god he is soooo hot",
      },
    ],
  },
  {
    id: "kikichi-announcement",
    authorId: "kikichi",
    caption:
      "WAITING YOU IN HOT HOT SPAIN CUTIES AND PIES! GET YOUR LAST TICKETS, JUST A DAY LEFT! YASS RIGHT HERE!! Tickets -> www.kikichi.tickets.com",
    image: assets.kikichiConcert,
    likes: 87534,
    comments: [
      {
        id: "c3",
        authorId: "ari",
        text: "!!!!!!!!!!!!!",
      },
    ],
  },
];
