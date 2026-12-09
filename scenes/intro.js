// Placeholder intro scene (text only). The real cutscene comes later.
// It introduces Alice and then triggers the "flood1" event.

export const introScene = {
  enter({ layer, runEvent, updateState }) {
    const wrap = document.createElement("div");
    wrap.className = "scene scene-intro";

    const card = document.createElement("div");
    card.className = "scene-card";

    const title = document.createElement("p");
    title.className = "scene-eyebrow";
    title.textContent = "lovelettuh";

    const heading = document.createElement("h2");
    heading.className = "scene-heading";
    heading.textContent = "Alice";

    const p1 = document.createElement("p");
    p1.className = "scene-text";
    p1.textContent =
      "Alice just joined a dating app. She is looking for love (or at least a decent date).";

    const p2 = document.createElement("p");
    p2.className = "scene-text";
    p2.textContent =
      "Her friend Becky is texting her the plan. What could possibly go wrong?";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "scene-button";
    button.textContent = "Continue";
    button.addEventListener("click", () => {
      updateState({ introDone: true });
      runEvent("flood1");
    });

    card.append(title, heading, p1, p2, button);
    wrap.append(card);
    layer.append(wrap);

    return {};
  },
};
