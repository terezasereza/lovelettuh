// Data-driven chat engine. A script is a set of nodes:
//   - a node shows one or more messages from the other person
//   - then optionally 1-3 choices for the player
//   - every choice points to the next node (or next: null to end the chat)
//
// Script shape inside a conversation in story data:
//   script: {
//     start: "n1",
//     nodes: {
//       n1: {
//         messages: [{ senderId: "tom", text: "hey" }],
//         choices: [{ id: "a", text: "hi", next: "n2" }],
//         event: "flood2" // optional, fired when this node is shown
//       },
//     },
//   }
//
// A node can use `text: "hey"` instead of `messages`. Progress is returned as a
// plain object so the shell can save it to localStorage.
//
// Message text can contain {placeholder} tokens; pass their values in
// `variables` to createChatEngine (e.g. {favoriteMovie: "Lord of the Rings"}).

const MAX_CHOICES = 3;

function resolveText(text, variables) {
  if (!variables || typeof variables !== "object") return text;
  return text.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(variables, key) &&
    typeof variables[key] === "string"
      ? variables[key]
      : match
  );
}

function hasNode(nodes, id) {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(nodes, id);
}

function normalizeScript(conversation) {
  const script = conversation && conversation.script;
  if (!script || typeof script !== "object") return null;

  const nodes = script.nodes;
  if (!nodes || typeof nodes !== "object" || Array.isArray(nodes)) return null;

  const nodeIds = Object.keys(nodes).filter(
    (id) => nodes[id] && typeof nodes[id] === "object"
  );
  if (!nodeIds.length) return null;

  const start =
    typeof script.start === "string" && hasNode(nodes, script.start)
      ? script.start
      : nodeIds[0];

  return { nodes, start };
}

function normalizeNodeMessages(node, nodeId, fallbackSenderId, variables) {
  if (!node || typeof node !== "object") return [];

  let list = node.messages;
  if (!Array.isArray(list)) {
    list = typeof node.text === "string" ? [{ text: node.text }] : [];
  }

  return list
    .map((message, index) => {
      if (!message) return null;
      const rawText = typeof message === "string" ? message : message.text;
      if (typeof rawText !== "string" || !rawText) return null;
      const text = resolveText(rawText, variables);

      return {
        id:
          message && typeof message.id === "string"
            ? message.id
            : `${nodeId}-m${index + 1}`,
        senderId:
          message && typeof message.senderId === "string"
            ? message.senderId
            : fallbackSenderId,
        text,
        time: message && typeof message.time === "string" ? message.time : "",
        // Optional marker used by scripted effects (e.g. shatter this message).
        key: message && typeof message.key === "string" ? message.key : undefined,
      };
    })
    .filter(Boolean);
}

function normalizeChoices(node, nodeId) {
  if (!node || !Array.isArray(node.choices)) return [];

  return node.choices
    .slice(0, MAX_CHOICES)
    .map((choice, index) => {
      if (!choice) return null;
      const text = typeof choice === "string" ? choice : choice.text;
      if (typeof text !== "string" || !text) return null;

      return {
        id:
          choice && typeof choice.id === "string"
            ? choice.id
            : `${nodeId}-c${index + 1}`,
        text,
        next:
          choice && typeof choice.next === "string" ? choice.next : null,
      };
    })
    .filter(Boolean);
}

function cleanSavedMessages(list) {
  if (!Array.isArray(list)) return [];

  return list
    .filter(
      (message) =>
        message &&
        typeof message.id === "string" &&
        typeof message.senderId === "string" &&
        typeof message.text === "string"
    )
    .map((message) => ({
      id: message.id,
      senderId: message.senderId,
      text: message.text,
      time: typeof message.time === "string" ? message.time : "",
      key: typeof message.key === "string" ? message.key : undefined,
    }));
}

export function createChatEngine({
  conversation,
  currentUserId = "",
  savedState = null,
  variables = null,
}) {
  const script = normalizeScript(conversation);
  if (!script) return null;

  const fallbackSenderId = conversation.withUserId || "them";
  let nodeId = script.start;
  let ended = false;
  let messages = normalizeNodeMessages(
    script.nodes[nodeId],
    nodeId,
    fallbackSenderId,
    variables
  );

  // Restore a saved transcript. If the script changed and the saved node no
  // longer exists, start over from the first node so the chat cannot break.
  if (savedState && typeof savedState === "object") {
    const savedMessages = cleanSavedMessages(savedState.messages);
    const savedNodeId =
      typeof savedState.nodeId === "string" ? savedState.nodeId : null;
    const savedEnded = Boolean(savedState.ended);
    const validNode = savedNodeId && hasNode(script.nodes, savedNodeId);

    // Only restore when the saved node still exists in the current script.
    if (savedMessages.length && validNode) {
      nodeId = savedNodeId;
      ended = savedEnded;

      // Old saves can contain a previous player id. A one-to-one chat only has
      // the partner and the player, so anything else is the player's own reply.
      // Without this, old replies render as blue "man" bubbles on the left.
      const partnerId = conversation.withUserId;
      messages = savedMessages.map((message) => {
        if (
          !currentUserId ||
          !partnerId ||
          message.senderId === partnerId ||
          message.senderId === currentUserId
        ) {
          return message;
        }
        return { ...message, senderId: currentUserId };
      });
    }
  }

  function currentNode() {
    return ended || !nodeId ? null : script.nodes[nodeId] || null;
  }

  function getMessages() {
    return messages.map((message) => ({ ...message }));
  }

  function getChoices() {
    const node = currentNode();
    if (!node) return [];
    return normalizeChoices(node, nodeId).map(({ id, text }) => ({ id, text }));
  }

  function isEnded() {
    return ended || !currentNode() || getChoices().length === 0;
  }

  function getState() {
    return { nodeId, ended, messages: getMessages() };
  }

  function getNodeEvent() {
    const node = currentNode();
    return node && typeof node.event === "string" ? node.event : null;
  }

  function choose(choiceId, time = "") {
    const node = currentNode();
    if (!node) return null;

    const choice = normalizeChoices(node, nodeId).find(
      (item) => item.id === choiceId
    );
    if (!choice) return null;

    const added = [
      {
        id: `choice-${messages.length + 1}`,
        senderId:
          typeof currentUserId === "string" && currentUserId
            ? currentUserId
            : fallbackSenderId,
        text: choice.text,
        time: typeof time === "string" ? time : "",
      },
    ];

    let event = null;
    const nextNode = choice.next ? script.nodes[choice.next] : null;
    if (nextNode) {
      nodeId = choice.next;
      added.push(...normalizeNodeMessages(nextNode, nodeId, fallbackSenderId, variables));
      // A node without choices has nothing left for the player to pick.
      ended = normalizeChoices(nextNode, nodeId).length === 0;
      event = typeof nextNode.event === "string" ? nextNode.event : null;
    } else {
      ended = true;
    }

    messages = messages.concat(added);
    return { messages: added, choices: getChoices(), ended, event };
  }

  return { getMessages, getChoices, getState, choose, isEnded, getNodeEvent };
}

// Used by the chat list before a scripted chat has been opened (and therefore
// before any progress is saved). Returns the newest visible message, or null.
export function previewChat(
  conversation,
  { currentUserId = "", savedState = null } = {}
) {
  const engine = createChatEngine({ conversation, currentUserId, savedState });
  if (!engine) return null;

  const messages = engine.getMessages();
  return messages.length ? messages[messages.length - 1] : null;
}
