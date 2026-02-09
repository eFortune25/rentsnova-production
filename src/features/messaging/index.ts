/**
 * Messaging Feature Module
 *
 * This is the public API of the messaging feature.
 * Other parts of the app should only import from this file.
 *
 * Usage:
 *   import { messageService, isMessagingEnabled } from "@/features/messaging";
 *   import type { Conversation, Message } from "@/features/messaging";
 */

// Types
export type {
  Conversation,
  Message,
  StartConversationParams,
  SendMessageParams,
} from "./types";

// Service
export { messageService } from "./services";
export type { MessageService } from "./services";

// Config / Feature Flags
export { isMessagingEnabled, isRealtimeEnabled } from "./config";

// Components
export { ConversationList } from "./components/ConversationList";
export { MessageThread } from "./components/MessageThread";
export { MessageInput } from "./components/MessageInput";
export { ConversationHeader } from "./components/ConversationHeader";
