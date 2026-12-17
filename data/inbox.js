// Inbox arrival sequence after the player finishes profile creation.
// Timings are in milliseconds.
import { conversations } from "./chats.js";

const tomConversationId = "tom-chat";
const beckyConversationId = "becky-chat";
const specialIds = new Set([tomConversationId, beckyConversationId]);

export const inboxFlow = {
  tomConversationId,
  beckyConversationId,
  // Every other conversation (the men) is revealed one by one after the
  // player closes Tom's chat, in data order.
  otherConversationIds: conversations
    .filter((conversation) => !specialIds.has(conversation.id))
    .map((conversation) => conversation.id),

  tomDelayMs: 1500,
  // After closing Tom's chat, the second man appears after this short beat.
  secondManDelayMs: 750,
  // After closing the second man's chat, the rest arrive automatically and
  // faster each time: delay = start * speedup^step (clamped to the minimum).
  manCascadeStartMs: 1000,
  manCascadeSpeedup: 0.78,
  manCascadeMinMs: 200,
  // Shake lead time after the last message arrives before the flood is due.
  floodShakeLeadMs: 3000,
};
