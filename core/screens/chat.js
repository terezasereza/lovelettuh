// One conversation: header, message history and the compose area at the bottom.
// Everything comes from story data + state; this file has no story-specific
// knowledge.

import { createAvatar } from "../components/avatar.js";
import { createDraftPanel } from "../components/draft-panel.js";

export function createChatView({
  conversation,
  user,
  assetBase,
  currentUserId,
  messages,
  choices = null,
  ended = false,
  draft,
  draftOpen,
  onBack,
  onSend,
  onChoose = null,
  onDraftToggle,
  onOpenProfile = null,
}) {
  const view = document.createElement("div");
  view.className = "chat-view";
  view.dataset.chatWith = conversation.withUserId || "";

  const header = document.createElement("header");
  header.className = "chat-header";

  const back = document.createElement("button");
  back.type = "button";
  back.className = "chat-back";
  back.setAttribute("aria-label", "Back to messages");
  back.textContent = "‹";
  back.addEventListener("click", onBack);

  const avatar = createAvatar(user, assetBase);
  avatar.classList.add("chat-header-avatar");

  // The profile picture is the only way into another character's profile.
  let avatarNode = avatar;
  if (typeof onOpenProfile === "function") {
    const profileButton = document.createElement("button");
    profileButton.type = "button";
    profileButton.className = "chat-header-profile";
    profileButton.setAttribute(
      "aria-label",
      `Open ${(user && user.name) || "profile"}'s profile`
    );
    profileButton.append(avatar);
    profileButton.addEventListener("click", onOpenProfile);
    avatarNode = profileButton;
  }

  const name = document.createElement("p");
  name.className = "chat-header-name";
  name.textContent = (user && user.name) || "Unknown";

  header.append(back, avatarNode, name);

  const history = document.createElement("ol");
  history.className = "chat-messages";

  function getBubbleAsset(message) {
    const isMine = message.senderId === currentUserId;
    const type = isMine ? "user" : message.senderId === "becky" ? "becky" : "man";
    const text = (message.text || "").trim();
    // Pick the smallest bubble PNG that fits comfortably. Short/long stay on
    // one line; longer messages switch to the tall "big" PNG and wrap to 2 rows.
    const size = text.length <= 12 ? "short" : text.length <= 26 ? "long" : "big";
    const files = {
      "becky-short": "Chatbubble-Becky-short.png",
      "becky-long": "Chatbubble-Becky-long.png",
      "becky-big": "Chatbubble-Becky-big.png",
      "man-short": "Chatbubble-Man-short.png",
      "man-long": "Chatbubble-Man-long.png",
      "man-big": "Chatbubble-man-big.png",
      "user-short": "Chatbubble-User-short.png",
      "user-long": "Chatbubble-User-long.png",
      "user-big": "Chatbubble-User-big.png",
    };
    return { type, size, file: files[`${type}-${size}`] };
  }

  function createMessageElement(message) {
    const item = document.createElement("li");

    // A date entry has no sender or text: it draws a divider between days.
    if (typeof message.date === "string") {
      item.className = "chat-date";
      item.textContent = message.date;
      return item;
    }

    const isMine = message.senderId === currentUserId;
    item.className = "chat-message";
    item.classList.add(isMine ? "chat-message--mine" : "chat-message--theirs");
    if (message.id) item.dataset.messageId = message.id;
    if (message.key) item.dataset.messageKey = message.key;

    const bubble = document.createElement("p");
    const { type, size, file } = getBubbleAsset(message);
    bubble.className = `chat-bubble chat-bubble--${type} chat-bubble--${size}`;
    bubble.textContent = message.text || "";
    if (file) {
      bubble.style.backgroundImage = `url("${assetBase}assets/chat-bubbles/${file}")`;
    }

    const time = document.createElement("span");
    time.className = "chat-time";
    time.textContent = message.time || "";

    item.append(bubble, time);
    return item;
  }

  function scrollToBottom() {
    history.scrollTop = history.scrollHeight;
  }

  function appendMessages(list) {
    for (const message of list) history.append(createMessageElement(message));
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function appendMessagesAnimated(list) {
    // Show the player's own message immediately, then reveal the other
    // person's messages one by one with a short typing delay.
    for (const message of list) {
      const isMine = message.senderId === currentUserId;
      if (!isMine) {
        const typing = document.createElement("li");
        typing.className = "chat-message chat-message--theirs chat-typing";
        typing.innerHTML = '<p class="chat-bubble chat-bubble--man chat-bubble--short chat-typing-bubble">...</p>';
        history.append(typing);
        scrollToBottom();
        await wait(700);
        typing.remove();
      }
      history.append(createMessageElement(message));
      scrollToBottom();
      if (!isMine) await wait(250);
    }
  }

  appendMessages(messages);

  const compose = document.createElement("div");
  compose.className = "chat-compose";

  let draftPanel = null;
  if (draft) {
    draftPanel = createDraftPanel(draft, { open: draftOpen, onToggle: onDraftToggle });
    compose.append(draftPanel.element);
  }

  if (Array.isArray(choices) && typeof onChoose === "function") {
    const choicePanel = document.createElement("div");
    choicePanel.className = "chat-choices";
    choicePanel.setAttribute("role", "group");
    choicePanel.setAttribute("aria-label", "Replies");

    function renderChoices(list, isEnded) {
      choicePanel.replaceChildren();
      choicePanel.classList.remove("is-locked");

      if (!list.length) {
        const note = document.createElement("p");
        note.className = "chat-choices-note";
        note.textContent = isEnded ? "End of chat." : "No reply yet.";
        choicePanel.append(note);
        return;
      }

      for (const choice of list) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chat-choice";
        button.dataset.choiceId = choice.id;
        button.textContent = choice.text;
        button.addEventListener("click", async () => {
          if (choicePanel.classList.contains("is-locked")) return;
          choicePanel.classList.add("is-locked");

          const result = onChoose(choice.id);
          if (!result) {
            choicePanel.classList.remove("is-locked");
            return;
          }

          await appendMessagesAnimated(result.messages || []);
          renderChoices(result.choices || [], Boolean(result.ended));
          scrollToBottom();
          if (typeof result.onAfterShow === "function") result.onAfterShow();
        });
        choicePanel.append(button);
      }
    }

    renderChoices(choices, ended);
    compose.append(choicePanel);
  } else {
    // Legacy transcript chats keep the old composer until they are migrated
    // to scripts. Scripted chats never show this form.
    const form = document.createElement("form");
    form.className = "chat-form";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "chat-input";
    input.placeholder = "Message";
    input.setAttribute("aria-label", "Message");
    input.autocomplete = "off";

    const send = document.createElement("button");
    send.type = "submit";
    send.className = "chat-send";
    send.textContent = "Send";

    form.append(input, send);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = input.value.trim();
      input.value = "";
      if (!text) return;

      const message = onSend(text);
      if (message) {
        history.append(createMessageElement(message));
        scrollToBottom();
      }
    });

    compose.append(form);
  }

  view.append(header, history, compose);

  function setInputEnabled(enabled) {
    const disabled = !enabled;
    view.classList.toggle("is-input-disabled", disabled);
    view.querySelectorAll("button, input, textarea").forEach((el) => {
      // keep the back button usable so the player isn't trapped
      if (el.classList.contains("chat-back")) return;
      el.disabled = disabled;
    });
  }

  function appendSystemMessage(text) {
    const item = document.createElement("li");
    item.className = "chat-date chat-system-note";
    item.textContent = text;
    history.append(item);
    scrollToBottom();
  }

  return {
    element: view,
    scrollToBottom,
    refreshDraft: () => draftPanel && draftPanel.refresh(),
    setInputEnabled,
    appendSystemMessage,
  };
}
