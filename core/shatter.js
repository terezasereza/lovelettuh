// Scripted "shatter" effect (prototype). Not a real fracture simulation:
// the bubble is replaced by 3 copies of the same element, each clipped with a
// different polygon. Each piece gets a simple rectangular physics body.

const { Bodies, Body, World } = window.Matter;

const DEFAULT_CLIPS = [
  "polygon(0% 0%, 68% 0%, 42% 58%, 0% 48%)",      // top-left shard
  "polygon(68% 0%, 100% 0%, 100% 62%, 56% 100%, 42% 58%)", // right shard
  "polygon(0% 48%, 42% 58%, 56% 100%, 0% 100%)",   // bottom shard
];

export function shatterBubble(element, options = {}) {
  if (!element) throw new Error("shatterBubble: element is required");
  const {
    world = null,
    container = element.parentElement,
    clips = DEFAULT_CLIPS,
    pieceClass = "shatter-piece",
  } = options;

  const rect = element.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  const left = rect.left - containerRect.left;
  const top = rect.top - containerRect.top;

  // Snapshot the bubble's look (text + background image/inline styles).
  const text = element.textContent || "";
  const bg = element.style.backgroundImage || "";
  const bgColor = element.style.backgroundColor || "";
  const classes = element.className || "";

  // Hide original before measuring clones (avoid flash).
  element.style.visibility = "hidden";

  const pieces = [];
  // Approximate center of each shard within the original bubble.
  const centers = [
    { x: width * 0.28, y: height * 0.26 },
    { x: width * 0.74, y: height * 0.40 },
    { x: width * 0.28, y: height * 0.76 },
  ];

  clips.slice(0, 3).forEach((clip, i) => {
    const piece = document.createElement("div");
    piece.className = `${classes} ${pieceClass}`.trim();
    piece.textContent = text;
    piece.style.position = "absolute";
    piece.style.left = "0";
    piece.style.top = "0";
    piece.style.width = width + "px";
    piece.style.height = height + "px";
    piece.style.margin = "0";
    piece.style.transformOrigin = "center center";
    piece.style.clipPath = clip;
    piece.style.webkitClipPath = clip;
    piece.style.pointerEvents = "none";
    piece.style.willChange = "transform";
    piece.style.visibility = "visible";
    if (bg) piece.style.backgroundImage = bg;
    if (bgColor) piece.style.backgroundColor = bgColor;

    container.appendChild(piece);

    // Physics body: simple rectangle approximating the piece.
    const pw = Math.max(30, width * 0.42);
    const ph = Math.max(24, height * 0.52);
    const cx = left + centers[i].x;
    const cy = top + centers[i].y;
    const body = Bodies.rectangle(cx, cy, pw, ph, {
      restitution: 0.2,
      friction: 0.8,
      frictionAir: 0.02,
      label: "shatter-piece",
    });
    // A small push apart + spin so the 3 pieces separate clearly.
    const pushes = [
      { x: -2.2, y: -3.2, spin: -0.08 },
      { x: 2.4, y: -2.6, spin: 0.09 },
      { x: -0.8, y: 1.8, spin: 0.04 },
    ];
    const push = pushes[i] || pushes[0];
    Body.setVelocity(body, { x: push.x + (Math.random() - 0.5) * 0.8, y: push.y + (Math.random() - 0.5) * 0.8 });
    Body.setAngularVelocity(body, push.spin + (Math.random() - 0.5) * 0.03);
    Body.setAngle(body, (Math.random() - 0.5) * 0.25);

    if (world) World.add(world, body);

    // offsetX/Y: how far the shard's center is from the full element's center.
    pieces.push({
      el: piece,
      body,
      width,
      height,
      offsetX: centers[i].x - width / 2,
      offsetY: centers[i].y - height / 2,
    });
  });

  // Remove original from layout after capturing.
  element.remove();

  return {
    pieces,
    // Call each frame to sync DOM to physics.
    render() {
      for (const p of pieces) {
        const { x, y } = p.body.position;
        const angle = p.body.angle;
        // Position the full-size clipped element so its shard center matches body center.
        const tx = x - p.width / 2 - p.offsetX;
        const ty = y - p.height / 2 - p.offsetY;
        p.el.style.transform = `translate(${tx}px, ${ty}px) rotate(${angle}rad)`;
      }
    },
    destroy() {
      for (const p of pieces) {
        if (world) World.remove(world, p.body);
        p.el.remove();
      }
    },
  };
}

export function shatterScreenShake(target = document.body, duration = 250) {
  target.classList.add("is-shaking");
  setTimeout(() => target.classList.remove("is-shaking"), duration);
}
