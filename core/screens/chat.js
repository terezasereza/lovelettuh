// One conversation: header, message history and the compose area at the bottom.
// Everything comes from story data + state; this file has no story-specific
// knowledge.

import { createAvatar } from "../components/avatar.js";
import { createDraftPanel } from "../components/draft-panel.js";
import { createBrokenMessage } from "../components/broken-message.js";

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
  onMessageShown = null,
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

  function getBubbleType(message) {
    const isMine = message.senderId === currentUserId;
    return isMine ? "user" : message.senderId === "becky" ? "becky" : "man";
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
    const type = getBubbleType(message);
    // SVG pixel-art bubble; sizing is driven by text + CSS (no PNG size buckets).
    bubble.className = `chat-bubble chat-bubble--${type}`;
    bubble.textContent = message.text || "";

    item.append(bubble);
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

  // Typing time for incoming messages: longer messages take longer to "type",
  // with a minimum so short replies still read as a typed response and a
  // maximum so long paragraphs don't stall the chat.
  const typingBaseMs = 400;
  const typingPerCharMs = 45;
  const typingMinMs = 700;
  const typingMaxMs = 3500;

  function typingDelayForText(text) {
    const length = typeof text === "string" ? text.length : 0;
    const delay = typingBaseMs + length * typingPerCharMs;
    return Math.min(typingMaxMs, Math.max(typingMinMs, delay));
  }

  async function appendMessagesAnimated(list) {
    // Timeline (ms from now) of when each message will become visible, using
    // the exact same delays as the reveal loop below. Callbacks can use this
    // to ramp effects across messages (e.g. the flood 2 screen shake).
    let offset = 0;
    const timeline = list.map((message) => {
      const isMine = message.senderId === currentUserId;
      if (!isMine) offset += typingDelayForText(message.text);
      const entry = { message, shownAtMs: offset };
      if (!isMine) offset += 250;
      return entry;
    });

    // Show the player's own message immediately, then reveal the other
    // person's messages one by one after a length-based typing indicator.
    for (let index = 0; index < list.length; index++) {
      const message = list[index];
      const isMine = message.senderId === currentUserId;
      if (!isMine) {
        const typing = document.createElement("li");
        typing.className = "chat-message chat-message--theirs chat-typing";
        const typingType = message.senderId === "becky" ? "becky" : "man";
        typing.innerHTML = `<p class="chat-bubble chat-bubble--${typingType} chat-typing-bubble"><span class="chat-typing-dot">.</span><span class="chat-typing-dot">.</span><span class="chat-typing-dot">.</span></p>`;
        history.append(typing);
        scrollToBottom();
        await wait(typingDelayForText(message.text));
        typing.remove();
      }
      history.append(createMessageElement(message));
      scrollToBottom();
      if (typeof onMessageShown === "function") {
        onMessageShown(message, {
          shownAtMs: timeline[index].shownAtMs,
          timeline,
        });
      }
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

  let brokenMessage = null;

  // Replace the shattered message with the 3-slot broken message. It keeps the
  // original bubble's exact size and updates live when fragments are found.
  function showBrokenMessage(messageKey) {
    // Saved progress may predate storing `key`, so fall back to message id.
    const item = history.querySelector(
      `[data-message-key="${messageKey}"], [data-message-id="${messageKey}"]`
    );
    if (!item) return null;
    const existing = item.querySelector(".broken-message");
    if (existing) return existing;
    const bubble = item.querySelector(".chat-bubble");
    if (!bubble) return null;
    if (brokenMessage) {
      brokenMessage.destroy();
      brokenMessage = null;
    }
    brokenMessage = createBrokenMessage(bubble);
    item.classList.add("chat-message--broken");
    item.replaceChildren(brokenMessage.element);
    return brokenMessage.element;
  }

  function destroy() {
    if (brokenMessage) {
      brokenMessage.destroy();
      brokenMessage = null;
    }
  }

  return {
    element: view,
    scrollToBottom,
    refreshDraft: () => draftPanel && draftPanel.refresh(),
    setInputEnabled,
    appendSystemMessage,
    showBrokenMessage,
    // Backwards-compatible alias from Stage 6.
    showBrokenMessagePlaceholder: showBrokenMessage,
    destroy,
  };
}
