export const assets = {
  // Profile pictures.
  alicePfp: "assets/oliviapfp.jpg",
  oliviaPfp: "assets/oliviapfp.jpg",
  beckyPfp: "assets/beckypfp.png",
  leoPfp: "assets/leo.svg",
  tomPfp: "assets/manpfp.png",
  noorPfp: "assets/noor.svg",
  queerNewsPfp: "assets/longbaconstore.jpg",
  kikichiPfp: "assets/kikichi-concert.jpg",

  // Profile photos. These are temporary stand-ins from the earlier concept;
  // replace the paths when the final profile art arrives. One entry per photo,
  // so each character's carousel can have a different number of photos.
  alicePhotos: [
    "assets/oliviapfp.jpg",
    "assets/oliviabg.jpg",
    "assets/aribg.jpg",
    "assets/kikichi-concert.jpg",
    "assets/longbaconstore.jpg",
  ],
  tomPhotos: ["assets/tylergay.jpg"],
  beckyPhotos: ["assets/beckypfp.png", "assets/cover.svg"],
  leoPhotos: [
    "assets/leo.svg",
    "assets/noor.svg",
    "assets/anna.svg",
    "assets/ari.svg",
    "assets/plant.svg",
  ],

  // Cover / banner images.
  oliviaCover: "assets/oliviabg.jpg",
  ariCover: "assets/aribg.jpg",
  defaultCover: "assets/cover.svg",
  queerNewsCover: "assets/longbaconstore.jpg",
  kikichiCover: "assets/kikichi-concert.jpg",

  // Post images.
  kikichiConcert: "assets/kikichi-concert.jpg",
  tylerGay: "assets/tylergay.jpg",
  readReceipt: "assets/read-receipt.svg",

  // Chat bubble graphics (physics/flood). Swappable per size. SVG versions keep
  // the pixel-art crisp at any display size.
  chatBubbles: {
    man: [
      { name: "short", src: "assets/chat-bubbles/Chatbubble-Man-short.svg", imgWidth: 283, imgHeight: 123, maxChars: 10, displayWidth: 180 },
      { name: "long", src: "assets/chat-bubbles/Chatbubble-Man-long.svg", imgWidth: 638, imgHeight: 123, maxChars: 28, displayWidth: 320 },
      { name: "big", src: "assets/chat-bubbles/Chatbubble-man-big.svg", imgWidth: 658, imgHeight: 242, maxChars: Infinity, displayWidth: 320 },
    ],
    becky: [
      { name: "short", src: "assets/chat-bubbles/Chatbubble-Becky-short.svg", imgWidth: 283, imgHeight: 123, maxChars: 10, displayWidth: 180 },
      { name: "long", src: "assets/chat-bubbles/Chatbubble-Becky-long.svg", imgWidth: 638, imgHeight: 123, maxChars: 28, displayWidth: 320 },
      { name: "big", src: "assets/chat-bubbles/Chatbubble-Becky-big.svg", imgWidth: 658, imgHeight: 242, maxChars: Infinity, displayWidth: 320 },
    ],
  },
};
