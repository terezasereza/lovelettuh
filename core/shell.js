import { story as baseStory } from "../data/story.js";
import { createChatEngine } from "./chat-engine.js";
import { createChatList } from "./screens/messages.js";
import { createChatView } from "./screens/chat.js";
import { createProfileView } from "./screens/profile.js";
import {
  initSceneManager,
  leaveScene,
  getSceneState,
  updateSceneState,
  setFragmentFound,
} from "./scene-manager.js";
import {
  runEvent,
  notifyChatClosed,
  tryStartPendingFlood,
  resumeInboxFlow,
} from "../data/events.js";
import { inboxFlow } from "../data/inbox.js";
import { introContent } from "../data/intro.js";
import {
  playShatterCutscene,
  cancelShatterCutscene,
  resumeShatterTextScreen,
} from "./shatter-cutscene.js";

// Image paths in data/assets.js are relative to the site root.
const assetBase = "";
const storageKey = `lovelettuh:story:${baseStory.id}:state`;

function resolveStoryFromIntro(base) {
  const sceneState = getSceneState();
  const profile = sceneState && sceneState.introProfile ? sceneState.introProfile : null;
  const alice = { ...base.users.alice };

  if (profile) {
    const name = typeof profile.username === "string" ? profile.username.trim() : "";
    const chosen = Array.isArray(profile.chosenPictures) ? profile.chosenPictures : [];
    const ornament = typeof profile.ornament === "string" ? profile.ornament.trim() : "";
    const hasIntroAnswers =
      Boolean(sceneState.introDone) ||
      Boolean(name) ||
      Boolean(profile.movie) ||
      Boolean(profile.music) ||
      Boolean(ornament) ||
      chosen.length > 0;

    if (hasIntroAnswers) {
      if (name) alice.name = name;
      if (Number.isFinite(Number(profile.age))) alice.age = Number(profile.age);
      // Gender and sexuality are fixed choices; keep data-driven labels.
      alice.sex = introContent.gender.display;
      alice.sexuality = introContent.sexuality.display;
      // The avatar is fixed in data (not player-chosen).
      if (introContent.fixedAvatar) alice.avatar = introContent.fixedAvatar;

      const byId = new Map(introContent.pictures.map((p) => [p.id, p.src]));
      const photos = chosen.map((id) => byId.get(id)).filter(Boolean);
      if (photos.length) alice.photos = photos;

      // Favorites picked during profile creation, as display-ready label/value pairs.
      const favorites = [];
      const movie = introContent.movie.options.find((option) => option.id === profile.movie);
      if (movie) favorites.push({ label: introContent.movie.label, value: movie.label });
      const music = introContent.music.options.find((option) => option.id === profile.music);
      if (music) favorites.push({ label: introContent.music.label, value: music.label });
      if (ornament) favorites.push({ label: introContent.ornament.label, value: ornament });
      if (favorites.length) alice.favorites = favorites;
    }
  }

  return { ...base, users: { ...base.users, alice } };
}

// Text variables available inside chat scripts (e.g. Becky's {favoriteMovie}).
// Falls back to the first movie option if the intro was skipped (dev/testing).
function favoriteMovieLabel() {
  const sceneState = getSceneState();
  const profile = sceneState && sceneState.introProfile ? sceneState.introProfile : null;
  const movie = introContent.movie.options.find((option) => option.id === (profile && profile.movie));
  return movie ? movie.label : introContent.movie.options[0].label;
}

const story = resolveStoryFromIntro(baseStory);

function cleanMessages(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((message) => message && typeof message.id === "string" && typeof message.text === "string")
    .map((message) => ({
      id: message.id,
      senderId: typeof message.senderId === "string" ? message.senderId : story.currentUserId,
      text: message.text,
      time: typeof message.time === "string" ? message.time : "",
      ...(typeof message.key === "string" ? { key: message.key } : {}),
    }));
}

// Storage can be disabled (private mode) or hold old/broken data, so always
// fall back to a clean state for this story. Old saves without the message
// fields simply get empty defaults.
function loadState() {
  const empty = {
    likedPosts: [],
    userComments: {},
    sentMessages: {},
    draftOpen: {},
    chatProgress: {},
  };
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return empty;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object") return empty;

    const likedPosts = Array.isArray(saved.likedPosts)
      ? [...new Set(saved.likedPosts.filter((id) => typeof id === "string"))]
      : [];

    const userComments = {};
    if (saved.userComments && typeof saved.userComments === "object") {
      for (const [postId, list] of Object.entries(saved.userComments)) {
        if (Array.isArray(list)) {
          userComments[postId] = list.filter(
            (comment) =>
              comment &&
              typeof comment.id === "string" &&
              typeof comment.authorId === "string" &&
              typeof comment.text === "string"
          );
        }
      }
    }

    const sentMessages = {};
    if (saved.sentMessages && typeof saved.sentMessages === "object") {
      for (const [conversationId, list] of Object.entries(saved.sentMessages)) {
        const messages = cleanMessages(list);
        if (messages.length) sentMessages[conversationId] = messages;
      }
    }

    const draftOpen = {};
    if (saved.draftOpen && typeof saved.draftOpen === "object") {
      for (const [conversationId, open] of Object.entries(saved.draftOpen)) {
        if (typeof open === "boolean") draftOpen[conversationId] = open;
      }
    }

    const chatProgress = {};
    if (saved.chatProgress && typeof saved.chatProgress === "object") {
      for (const [conversationId, progress] of Object.entries(saved.chatProgress)) {
        if (!progress || typeof progress !== "object") continue;
        const messages = cleanMessages(progress.messages);
        if (!messages.length) continue;
        chatProgress[conversationId] = {
          nodeId: typeof progress.nodeId === "string" ? progress.nodeId : null,
          ended: Boolean(progress.ended),
          messages,
        };
      }
    }

    return {
      likedPosts,
      userComments,
      sentMessages,
      draftOpen,
      chatProgress,
    };
  } catch (error) {
    // Ignore unavailable or invalid storage.
    return empty;
  }
}

function saveState() {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        likedPosts: state.likedPosts,
        userComments: state.userComments,
        sentMessages: state.sentMessages,
        draftOpen: state.draftOpen,
        chatProgress: state.chatProgress,
      })
    );
  } catch (error) {
    // Ignore unavailable storage: changes work for this visit.
  }
}

const state = {
  tab: "messages",
  storyId: story.id,
  // Which profile is on top is session-only: a reload lands back on a tab.
  profileUserId: story.currentUserId,
  ...loadState(),
};

const titles = {
  messages: "Chats",
  profile: "Profile",
};

const titleEl = document.querySelector("#screen-title");
const tabButtons = document.querySelectorAll("[data-tab]");
const screens = document.querySelectorAll("[data-screen]");

function showTab(tabId) {
  // Old history entries may still point at the removed feed tab.
  if (!titles[tabId]) tabId = "messages";
  state.tab = tabId;
  titleEl.textContent = titles[tabId];
  app.classList.toggle("is-profile-active", tabId === "profile");

  // Keep Alice's own profile in sync with intro/profile-creation answers.
  if (tabId === "profile" && typeof refreshOwnProfileFromIntro === "function") {
    refreshOwnProfileFromIntro();
  }

  screens.forEach((screen) => {
    screen.hidden = screen.dataset.screen !== tabId;
  });

  tabButtons.forEach((button) => {
    if (button.dataset.tab === tabId) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  // Flood 1 waits until it is due AND the inbox is actually visible.
  tryStartPendingFlood();
}

tabButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showTab(button.dataset.tab);
  });
});

const profileScreen = document.querySelector('[data-screen="profile"]');
let ownProfile = createProfileView({
  userId: story.currentUserId,
  users: story.users,
  assetBase,
});
profileScreen.replaceChildren(ownProfile.element);

function refreshOwnProfileFromIntro() {
  const fresh = resolveStoryFromIntro(baseStory);
  // Replace rather than merge so old answers don't linger after a replay.
  story.users.alice = fresh.users.alice;
  // Rebuild the bottom "my profile" sheet so it reflects intro answers.
  // Only safe/simple when we're on the own profile (no other profile stacked).
  if (profileStack.length === 1 && currentProfile().userId === story.currentUserId) {
    const scrollTop = ownProfile.scroll.scrollTop;
    const rebuilt = createProfileView({
      userId: story.currentUserId,
      users: story.users,
      assetBase,
    });
    ownProfile.element.replaceWith(rebuilt.element);
    ownProfile = rebuilt;
    profileStack[0].view = ownProfile;
    requestAnimationFrame(() => { ownProfile.scroll.scrollTop = scrollTop; });
  } else {
    // Stacked profiles: update the data; next open will show it.
    // Also update the stored bottom view reference's user data is already
    // reflected because it read from story.users at creation time.
  }
}

const app = document.querySelector(".app");
const messagesScreen = document.querySelector('[data-screen="messages"]');
let activeChat = null;

// Profiles are stacked like sheets of paper. The bottom sheet is always the
// player's own profile; each friend adds one with its own back button.
const profileStack = [
  { userId: story.currentUserId, view: ownProfile, scrollTop: 0, fromChatId: null },
];

function currentProfile() {
  return profileStack[profileStack.length - 1];
}

function pushProfile(userId, { fromChatId = null } = {}) {
  const previous = currentProfile();
  previous.scrollTop = previous.view.scroll.scrollTop;
  previous.view.element.hidden = true;

  const view = createProfileView({
    userId,
    users: story.users,
    assetBase,
    onBack: closeProfile,
  });

  view.element.classList.add("is-pushed");
  profileStack.push({ userId, view, scrollTop: 0, fromChatId });
  profileScreen.append(view.element);
  state.profileUserId = userId;
  app.classList.add("is-profile-open");
  showTab("profile");
}

function popProfile() {
  const entry = profileStack.pop();
  entry.view.element.remove();

  const top = currentProfile();
  top.view.element.hidden = false;
  state.profileUserId = top.userId;
  if (profileStack.length === 1) app.classList.remove("is-profile-open");
  if (top.scrollTop) {
    // A hidden element cannot scroll, so restore after it is visible again.
    requestAnimationFrame(() => { top.view.scroll.scrollTop = top.scrollTop; });
  }
}

function closeProfile() {
  if (profileStack.length <= 1) return;

  const entry = currentProfile();
  popProfile();

  // A profile opened from a chat closes back onto that same chat. The chat
  // itself was never removed, so its messages and choices are still there.
  if (entry.fromChatId && activeChat && activeChat.id === entry.fromChatId) {
    showTab("messages");
  }

  if (history.state && history.state.profileUserId) history.back();
}

function openProfileTo(userId, { pushHistory = true, fromChatId = null } = {}) {
  if (!story.users[userId] || currentProfile().userId === userId) return;

  const index = profileStack.findIndex((entry) => entry.userId === userId);
  if (index >= 0) {
    // Forward navigation to a profile that is still in the stack.
    while (profileStack.length - 1 > index) popProfile();
    return;
  }

  // Otherwise start fresh from My profile, then open this one.
  while (profileStack.length > 1) popProfile();
  pushProfile(userId, { fromChatId });
  if (pushHistory) {
    history.pushState(
      {
        profileUserId: userId,
        chatId: fromChatId,
        tab: fromChatId ? "messages" : "profile",
      },
      ""
    );
  }
}

function openChatProfile(userId) {
  if (!activeChat) return;
  openProfileTo(userId, { fromChatId: activeChat.id });
}

function closeAllProfiles() {
  while (profileStack.length > 1) popProfile();
}

function allMessages(conversation) {
  return [...(conversation.messages || []), ...(state.sentMessages[conversation.id] || [])];
}

function displayTime() {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch (error) {
    return "Now";
  }
}

// Which chats are unlocked in the inbox. Before the post-intro sequence
// starts (or once flood 1 is done), everything is visible so old saves and
// dev testing keep working.
function isConversationVisible(conversationId) {
  const sceneState = getSceneState();
  if (sceneState.flood1Done) return true;
  if (!sceneState.inboxStarted) return true;

  if (conversationId === inboxFlow.beckyConversationId) return false;
  if (conversationId === inboxFlow.tomConversationId) {
    return Boolean(sceneState.tomRevealed);
  }

  const index = inboxFlow.otherConversationIds.indexOf(conversationId);
  if (index === -1) return true;
  return (
    Boolean(sceneState.tomChatClosed) &&
    index < (Number(sceneState.menRevealed) || 0)
  );
}

// Shared screen shake controller.
// - Flood 1: starts at full strength when every guy is in the inbox and fades
//   out smoothly after the pink bubble is tapped (flood1Done).
// - Flood 2: ramps from a low intensity to full strength between Becky's
//   "let me find the address" message and the shattering date message, then
//   stops instantly on impact.
const SHAKE_FADE_TAU_MS = 130;
const SHAKE_RAMP_MIN = 0.15;
let flood1ShakeOn = false;
let shakeRamp = null; // { startTs, durationMs, startAmount, holdAtMax }
let shakeAmount = 0;
let shakeRaf = null;
let shakeLastTs = 0;
const shakeRoot = document.documentElement;

function resetShakeVars() {
  shakeRoot.style.setProperty("--screen-shake-x", "0px");
  shakeRoot.style.setProperty("--screen-shake-y", "0px");
  shakeRoot.style.setProperty("--screen-shake-rot", "0deg");
}

function stopShakeLoop() {
  if (shakeRaf !== null) {
    cancelAnimationFrame(shakeRaf);
    shakeRaf = null;
  }
  shakeAmount = 0;
  document.body.classList.remove("is-shaking");
  resetShakeVars();
}

function shakeFrame(ts) {
  if (!document.body.classList.contains("is-shaking")) {
    stopShakeLoop();
    return;
  }

  if (shakeRamp) {
    if (shakeRamp.holdAtMax) {
      shakeAmount = 1;
    } else {
      const progress =
        shakeRamp.durationMs <= 0
          ? 1
          : Math.min(1, Math.max(0, (ts - shakeRamp.startTs) / shakeRamp.durationMs));
      shakeAmount =
        shakeRamp.startAmount + (1 - shakeRamp.startAmount) * progress;
      if (progress >= 1) shakeRamp.holdAtMax = true;
    }
  } else if (flood1ShakeOn) {
    shakeAmount = 1;
  } else {
    const dt = Math.min(50, Math.max(0, ts - shakeLastTs));
    shakeAmount *= Math.exp(-dt / SHAKE_FADE_TAU_MS);
    if (shakeAmount < 0.01) {
      stopShakeLoop();
      return;
    }
  }
  shakeLastTs = ts;

  const t = ts / 1000;
  const x = Math.sin(t * 46) * 4 * shakeAmount;
  const y = Math.cos(t * 38) * 2.5 * shakeAmount;
  const rot = Math.sin(t * 52) * 0.35 * shakeAmount;
  shakeRoot.style.setProperty("--screen-shake-x", `${x.toFixed(2)}px`);
  shakeRoot.style.setProperty("--screen-shake-y", `${y.toFixed(2)}px`);
  shakeRoot.style.setProperty("--screen-shake-rot", `${rot.toFixed(3)}deg`);

  shakeRaf = requestAnimationFrame(shakeFrame);
}

function startShakeLoop() {
  if (shakeRaf === null) {
    shakeLastTs = performance.now();
    shakeRaf = requestAnimationFrame(shakeFrame);
  }
  document.body.classList.add("is-shaking");
}

function startShakeRamp(durationMs, minAmount = SHAKE_RAMP_MIN) {
  const startAmount = Math.min(1, Math.max(0, Number(minAmount) || 0));
  shakeRamp = {
    startTs: performance.now(),
    durationMs: Math.max(0, Number(durationMs) || 0),
    startAmount,
    holdAtMax: false,
  };
  shakeAmount = startAmount;
  resetShakeVars();
  startShakeLoop();
}

function finishShakeRamp() {
  if (!shakeRamp) return;
  shakeRamp.holdAtMax = true;
  shakeAmount = 1;
}

function stopShakeInstantly() {
  shakeRamp = null;
  stopShakeLoop();
}

function syncScreenShake() {
  const sceneState = getSceneState();
  const total = inboxFlow.otherConversationIds.length;
  const active =
    Boolean(sceneState.inboxStarted) &&
    !sceneState.flood1Done &&
    (Number(sceneState.menRevealed) || 0) >= total;

  if (active) {
    if (!flood1ShakeOn) {
      flood1ShakeOn = true;
      shakeAmount = 1;
      resetShakeVars();
      startShakeLoop();
    }
  } else if (flood1ShakeOn) {
    // Keep the loop running for a moment so the remaining shake fades out.
    flood1ShakeOn = false;
    startShakeLoop();
  }
}

const chatList = createChatList({
  conversations: story.conversations || [],
  users: story.users,
  assetBase,
  currentUserId: story.currentUserId,
  state,
  onOpen: (conversationId) => openConversation(conversationId),
  isConversationVisible,
});
messagesScreen.replaceChildren(chatList.element);

function closeConversation({ updateHistory = true } = {}) {
  if (!activeChat) return;
  const closedId = activeChat.id;
  if (typeof activeChat.view.destroy === "function") activeChat.view.destroy();
  activeChat.view.element.classList.remove("is-active");
  activeChat.view.element.remove();
  activeChat = null;
  app.classList.remove("is-chat-open");
  chatList.render();
  chatList.element.hidden = false;
  if (updateHistory && history.state && history.state.chatId) history.back();
  notifyChatClosed(closedId);
  tryStartPendingFlood();
}

function openConversation(conversationId, { pushHistory = true } = {}) {
  const conversation = (story.conversations || []).find((item) => item.id === conversationId);
  if (!conversation) return;
  if (activeChat && activeChat.id === conversationId) return;
  if (activeChat) closeConversation({ updateHistory: false });

  const user = story.users[conversation.withUserId] || { name: "Unknown" };

  // Scripted chats use the choice engine. Legacy transcript chats keep their
  // old message list and composer until the story data is migrated.
  let messages = allMessages(conversation);
  let choices = null;
  let ended = false;
  let onChoose = null;

  if (conversation.script) {
    const engine = createChatEngine({
      conversation,
      currentUserId: story.currentUserId,
      savedState: state.chatProgress[conversation.id],
      variables: { favoriteMovie: favoriteMovieLabel() },
    });

    if (engine) {
      messages = engine.getMessages();
      choices = engine.getChoices();
      ended = engine.isEnded();

      onChoose = (choiceId) => {
        const result = engine.choose(choiceId, displayTime());
        if (!result) return null;
        state.chatProgress[conversation.id] = engine.getState();
        saveState();
        chatList.render();
        // Fire any scripted node event after the new messages have been shown.
        if (result.event) {
          result.onAfterShow = () => {
            runEvent(result.event, { conversationId, messageKey: "becky-date" });
          };
        }
        return result;
      };
    }
  }

  const view = createChatView({
    conversation,
    user,
    assetBase,
    currentUserId: story.currentUserId,
    messages,
    choices,
    ended,
    draft: conversation.draft,
    draftOpen: Boolean(state.draftOpen[conversation.id]),
    onBack: closeConversation,
    onChoose,
    onOpenProfile: () => openChatProfile(conversation.withUserId),
    onMessageShown(message, info = {}) {
      const key = message && message.key;
      if (key === "becky-address-hint") {
        const timeline = Array.isArray(info.timeline) ? info.timeline : [];
        const startAt = Number(info.shownAtMs) || 0;
        const target = timeline.find(
          (entry) => entry.message && entry.message.key === "becky-date"
        );
        startShakeRamp(target ? Math.max(0, target.shownAtMs - startAt) : 0);
      } else if (key === "becky-date") {
        finishShakeRamp();
      }
    },
    onDraftToggle(open) {
      state.draftOpen[conversation.id] = open;
      saveState();
    },
    onSend(text) {
      const message = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderId: story.currentUserId,
        text,
        time: displayTime(),
      };
      if (!state.sentMessages[conversation.id]) state.sentMessages[conversation.id] = [];
      state.sentMessages[conversation.id].push(message);
      saveState();
      chatList.render();
      return message;
    },
  });

  activeChat = { id: conversationId, view };
  chatList.element.hidden = true;
  messagesScreen.append(view.element);
  view.element.classList.add("is-active");
  app.classList.add("is-chat-open");
  // The shattered message stays broken when the chat is opened again / reloaded.
  if (getSceneState().shattered && conversationId === "becky-chat") {
    view.showBrokenMessage("becky-date");
  }
  if (pushHistory) history.pushState({ chatId: conversationId, tab: state.tab }, "");

  requestAnimationFrame(() => {
    view.scrollToBottom();
    view.refreshDraft();
  });
}

window.addEventListener("popstate", (event) => {
  const target = event.state || {};

  // Always rebuild from a clean stack. A profile opened from a chat sits on
  // top of that chat, so the chat must exist again before the profile.
  closeAllProfiles();

  if (target.chatId) {
    showTab("messages");
    openConversation(target.chatId, { pushHistory: false });
  } else if (activeChat) {
    closeConversation({ updateHistory: false });
  }

  if (target.profileUserId) {
    openProfileTo(target.profileUserId, {
      pushHistory: false,
      fromChatId: target.chatId || null,
    });
    return;
  }

  showTab(target.tab || "messages");
});

// A reload lands on a tab (and restores an open chat, as before). It does not
// restore the profile stack: the player starts again from My profile.
const initialState = history.state || {};
showTab(initialState.tab || "messages");
if (initialState.chatId) openConversation(initialState.chatId, { pushHistory: false });

function openConversationFromEvent(conversationId) {
  leaveScene();
  // Clear the intro hash so a reload doesn't replay the intro route.
  if (location.hash === "#/intro") {
    history.replaceState(history.state, "", location.pathname + location.search);
  }
  showTab("messages");
  openConversation(conversationId, { pushHistory: true });
}

// True only when the player is looking at the inbox itself: Chats tab active,
// no chat open, no profile sheet, no scene overlay.
function isInboxVisible() {
  const sceneLayer = document.getElementById("scene-layer");
  if (sceneLayer && !sceneLayer.hidden) return false;
  return state.tab === "messages" && !activeChat && profileStack.length === 1;
}

function showInbox() {
  closeAllProfiles();
  if (activeChat) closeConversation({ updateHistory: false });
  showTab("messages");
}

// Small hook for scripted events (flood -> open chat, etc.).
window.lovelettuh = {
  openConversation: openConversationFromEvent,
  refreshInbox() {
    chatList.render();
    syncScreenShake();
    tryStartPendingFlood();
  },
  isInboxVisible,
  showInbox,
  stopShakeInstantly,
  chatContext: {
    getActiveChatView() {
      return activeChat ? activeChat.view : null;
    },
    getActiveChatId() {
      return activeChat ? activeChat.id : null;
    },
  },
  // Scene/game progress helpers (handy for testing from the console).
  getSceneState,
  updateSceneState,
  setFragmentFound,
  // Cutscene console helpers.
  playShatterCutscene,
  cancelShatterCutscene,
  resumeShatterTextScreen,
};

// Testing hook from the shatter plan: setFragmentFound(1..3, true/false).
window.setFragmentFound = setFragmentFound;

// Scene routing (e.g. #/intro). Runs after the base UI is ready.
initSceneManager();

// A reload during the cutscene's text screen resumes there (without replaying
// the shatter). Once Continue has finished, the cutscene never replays.
const savedSceneState = getSceneState();
if (savedSceneState.shattered && !savedSceneState.shatterCutsceneDone) {
  resumeShatterTextScreen();
}

// Resume the inbox arrival sequence after a reload at any stage.
syncScreenShake();
resumeInboxFlow();


