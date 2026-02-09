/**
 * MessageService Interface
 *
 * This defines the contract for messaging operations.
 * Implementations:
 * - mockMessageService.ts (in-memory, for development)
 * - supabaseMessageService.ts (real database, for production)
 *
 * UI components should only depend on this interface, not implementations.
 */

import type {
  Conversation,
  Message,
  StartConversationParams,
  SendMessageParams,
} from "../types";

export interface MessageService {
  /**
   * Get all conversations for a user (landlord or tenant)
   */
  listConversations(userId: string): Promise<Conversation[]>;

  /**
   * Get a single conversation by ID
   */
  getConversation(conversationId: string): Promise<Conversation | null>;

  /**
   * Get all messages in a conversation, ordered by createdAt
   */
  listMessages(conversationId: string): Promise<Message[]>;

  /**
   * Send a new message in a conversation
   */
  sendMessage(params: SendMessageParams): Promise<Message>;

  /**
   * Start a new conversation (used by "Message Landlord" button)
   * Returns existing conversation if one already exists for the unit+tenant
   */
  startConversation(params: StartConversationParams): Promise<Conversation>;

  /**
   * Mark a tour as completed (landlord action)
   * This enables the apply button for the tenant
   */
  setTourCompleted(conversationId: string, completed: boolean): Promise<Conversation>;

  /**
   * Mark all messages in a conversation as read for a user
   */
  markAsRead(conversationId: string, userId: string): Promise<void>;

  /**
   * Get total unread message count for a user
   */
  getUnreadCount(userId: string): Promise<number>;

  /**
   * Find existing conversation between landlord and tenant for a unit
   */
  findConversation(unitId: string, tenantId: string): Promise<Conversation | null>;
}
