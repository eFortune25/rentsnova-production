/**
 * Messaging Types - API Contract
 * These types define the shape of data for the messaging system.
 * UI and services must conform to these types.
 * Changing these types requires updating both UI and services.
 */

export interface Conversation {
  id: string;
  unitId: string;
  unitLabel: string;
  propertyId: string;
  propertyName: string;
  landlordId: string;
  landlordName: string;
  tenantId: string;
  tenantName: string;
  lastMessage: string | null;
  lastMessageAt: Date | null;
  updatedAt: Date;
  createdAt: Date;
  /** Has the tenant completed a tour of the property? */
  tourCompleted: boolean;
  /** Is the apply button enabled? (Only after tour completed) */
  applyEnabled: boolean;
  /** Unread message count for the current user */
  unreadCount: number;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: "landlord" | "tenant";
  body: string;
  createdAt: Date;
  read: boolean;
}

/**
 * Params for starting a new conversation
 */
export interface StartConversationParams {
  unitId: string;
  unitLabel: string;
  propertyId: string;
  propertyName: string;
  landlordId: string;
  landlordName: string;
  tenantId: string;
  tenantName: string;
}

/**
 * Params for sending a message
 */
export interface SendMessageParams {
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: "landlord" | "tenant";
  body: string;
}
