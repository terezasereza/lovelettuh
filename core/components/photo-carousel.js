// Swipeable photo carousel used by the profile screen.
// Touch and mouse both use Pointer Events. One photo is visible at a time and
// the ends are hard stops: dragging past the first/last photo springs back.

function urlFor(assetBase, path) {
  if (!path) return "";
  if (/^(?:[a-z]+:|\/)/i.test(path)) return path;
  return assetBase + path;
}

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((word) => word[0]).join("").toUpperCase() || "?";
}

function createPlaceholder(name) {
  const placeholder = document.createElement("div");
  placeholder.className = "photo-carousel-placeholder";

  const mark = document.createElement("span");
  mark.className = "photo-carousel-initials";
  mark.textContent = initials(name);

  const label = document.createElement("span");
  label.className = "photo-carousel-placeholder-label";
  label.textContent = "No photo";

  placeholder.append(mark, label);
  return placeholder;
}

function createSlide({ name, path, index, total, assetBase }) {
  const slide = document.createElement("div");
  slide.className = "photo-carousel-slide";
  slide.setAttribute("role", "group");
  slide.setAttribute("aria-roledescription", "slide");
  slide.setAttribute("aria-label", `Photo ${index + 1} of ${total}`);

  const url = urlFor(assetBase, path);
  if (!url) {
    slide.append(createPlaceholder(name));
    return slide;
  }

  const image = document.createElement("img");
  image.className = "photo-carousel-image";
  image.alt = `${text(name) || "Profile"} photo ${index + 1}`;
  image.draggable = false;
  image.addEventListener(
    "error",
    () => {
      image.remove();
      slide.append(createPlaceholder(name));
    },
    { once: true }
  );
  image.src = url;
  slide.append(image);
  return slide;
}

function createZone(side) {
  const zone = document.createElement("span");
  zone.className = `photo-carousel-zone is-${side}`;
  zone.setAttribute("aria-hidden", "true");
  zone.textContent = side === "left" ? "‹" : "›";
  return zone;
}

export function createPhotoCarousel({ name = "", photos = [], assetBase = "" } = {}) {
  const paths = (Array.isArray(photos) ? photos : [])
    .map((photo) => text(photo))
    .filter(Boolean);

  const root = document.createElement("div");
  root.className = "photo-carousel";

  if (!paths.length) {
    root.classList.add("is-empty");
    root.append(createPlaceholder(name));
    return root;
  }

  const total = paths.length;
  let index = 0;

  const track = document.createElement("div");
  track.className = "photo-carousel-track";

  const slides = paths.map((path, slideIndex) =>
    createSlide({ name, path, index: slideIndex, total, assetBase })
  );
  track.append(...slides);
  root.append(track);

  let segments = [];
  let leftZone = null;
  let rightZone = null;

  if (total > 1) {
    root.classList.add("is-swipeable");
    root.tabIndex = 0;
    root.setAttribute("role", "region");
    root.setAttribute("aria-roledescription", "carousel");
    root.setAttribute(
      "aria-label",
      `${text(name) || "Profile"} photos. Use the left and right arrow keys to change photo.`
    );

    const indicator = document.createElement("div");
    indicator.className = "photo-carousel-indicator";
    indicator.setAttribute("aria-hidden", "true");

    segments = paths.map(() => {
      const segment = document.createElement("span");
      segment.className = "photo-carousel-segment";
      indicator.append(segment);
      return segment;
    });

    leftZone = createZone("left");
    rightZone = createZone("right");
    root.append(indicator, leftZone, rightZone);
  }

  function paint() {
    track.classList.remove("is-dragging");
    track.style.transform = `translate3d(${-index * 100}%, 0, 0)`;

    segments.forEach((segment, segmentIndex) => {
      segment.classList.toggle("is-current", segmentIndex === index);
    });

    slides.forEach((slide, slideIndex) => {
      slide.setAttribute("aria-hidden", slideIndex === index ? "false" : "true");
    });

    if (leftZone) leftZone.classList.toggle("is-off", index === 0);
    if (rightZone) rightZone.classList.toggle("is-off", index === total - 1);
  }

  function goTo(nextIndex) {
    index = Math.max(0, Math.min(total - 1, nextIndex));
    paint();
  }

  paint();

  if (total > 1) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocity = 0;
    let width = 1;
    let mode = "idle";

    function releasePointer() {
      if (pointerId === null) return;
      try {
        root.releasePointerCapture(pointerId);
      } catch (error) {
        // The pointer may already be released.
      }
      pointerId = null;
      mode = "idle";
      root.classList.remove("is-grabbing");
    }

    function resetTrack() {
      paint();
    }

    root.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;

      pointerId = event.pointerId;
      startX = lastX = event.clientX;
      startY = event.clientY;
      lastTime = event.timeStamp;
      velocity = 0;
      width = root.getBoundingClientRect().width || 1;
      mode = "pending";

      try {
        root.setPointerCapture(pointerId);
      } catch (error) {
        // Synthetic events and some browsers cannot capture this pointer.
      }

      root.focus({ preventScroll: true });
    });

    root.addEventListener("pointermove", (event) => {
      if (event.pointerId !== pointerId) return;

      const dx = event.clientX - startX;
      const dy = event.clientY - startY;

      if (mode === "pending") {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;

        // Give clear priority to vertical page scrolling.
        if (Math.abs(dy) >= Math.abs(dx) * 1.2) {
          mode = "vertical";
          return;
        }

        mode = "drag";
        root.classList.add("is-grabbing");
      }

      if (mode !== "drag") return;

      if (event.cancelable) event.preventDefault();

      const elapsed = Math.max(1, event.timeStamp - lastTime);
      velocity = (event.clientX - lastX) / elapsed;
      lastX = event.clientX;
      lastTime = event.timeStamp;

      // Moving past the first or last photo gets resistance, then springs back.
      const atStart = index === 0 && dx > 0;
      const atEnd = index === total - 1 && dx < 0;
      const offset = atStart || atEnd ? dx * 0.35 : dx;

      track.classList.add("is-dragging");
      track.style.transform = `translate3d(calc(${-index * 100}% + ${offset}px), 0, 0)`;
    });

    root.addEventListener("pointerup", (event) => {
      if (event.pointerId !== pointerId) return;

      const wasDragging = mode === "drag";
      const wasClick = mode === "pending";
      const dx = event.clientX - startX;

      if (wasDragging) {
        const threshold = width * 0.18;
        // Ignore an old flick if the finger rested before lifting.
        const flick = event.timeStamp - lastTime > 100 ? 0 : velocity;
        let nextIndex = index;

        if (dx < -threshold || flick < -0.35) nextIndex = index + 1;
        else if (dx > threshold || flick > 0.35) nextIndex = index - 1;

        index = Math.max(0, Math.min(total - 1, nextIndex));
        paint();
      } else if (wasClick && event.pointerType !== "touch") {
        // On desktop, the left/right edge zones act as previous/next buttons.
        const rect = root.getBoundingClientRect();
        const x = event.clientX - rect.left;

        if (x <= rect.width * 0.2) goTo(index - 1);
        else if (x >= rect.width * 0.8) goTo(index + 1);
        else resetTrack();
      } else {
        resetTrack();
      }

      releasePointer();
    });

    root.addEventListener("pointercancel", (event) => {
      if (event.pointerId !== pointerId) return;
      resetTrack();
      releasePointer();
    });

    root.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(index + 1);
      }
    });

    // Desktop arrows work without clicking the photos first, but only while
    // this carousel is actually on screen (hidden profiles ignore the keys).
    function onDocumentKeydown(event) {
      if (!root.isConnected) {
        document.removeEventListener("keydown", onDocumentKeydown);
        return;
      }
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!root.getClientRects().length) return;

      const target = event.target;
      if (target && typeof target.closest === "function" && target.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(index + 1);
      }
    }

    document.addEventListener("keydown", onDocumentKeydown);
  }

  return root;
}
