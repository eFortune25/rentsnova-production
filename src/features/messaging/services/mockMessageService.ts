/**
 * Mock Message Service
 *
 * In-memory implementation for development and testing.
 * Uses simple arrays - no localStorage to avoid cross-browser issues.
 *
 * Replace with supabaseMessageService.ts for production.
 */

import type { MessageService } from "./types";
import type {
  Conversation,
  Message,
  StartConversationParams,
  SendMessageParams,
} from "../types";

// ============================================
// IN-MEMORY STORE (reset on page refresh)
// ============================================

let conversations: Conversation[] = [
  {
    id: "conv-1",
    unitId: "unit-1",
    unitLabel: "Unit A1",
    propertyId: "prop-1",
    propertyName: "Sunset Heights",
    landlordId: "1",
    landlordName: "John Landlord",
    tenantId: "tenant-1",
    tenantName: "Marie Dupont",
    lastMessage: "Thank you for the information!",
    lastMessageAt: new Date("2024-12-15T10:30:00"),
    updatedAt: new Date("2024-12-15T10:30:00"),
    createdAt: new Date("2024-12-10T09:00:00"),
    tourCompleted: true,
    applyEnabled: true,
    unreadCount: 1,
  },
  {
    id: "conv-2",
    unitId: "unit-3",
    unitLabel: "Unit B1",
    propertyId: "prop-2",
    propertyName: "Green Valley Apartments",
    landlordId: "1",
    landlordName: "John Landlord",
    tenantId: "tenant-2",
    tenantName: "Jean Kamga",
    lastMessage: "When is the next rent due?",
    lastMessageAt: new Date("2024-12-14T14:20:00"),
    updatedAt: new Date("2024-12-14T14:20:00"),
    createdAt: new Date("2024-12-13T11:00:00"),
    tourCompleted: false,
    applyEnabled: false,
    unreadCount: 0,
  },
];

let messages: Message[] = [
  {
    id: "msg-1",
    conversationId: "conv-1",
    senderId: "1",
    senderName: "John Landlord",
    senderRole: "landlord",
    body: "Welcome to Sunset Heights! Let me know if you have any questions.",
    createdAt: new Date("2024-12-10T09:00:00"),
    read: true,
  },
  {
    id: "msg-2",
    conversationId: "conv-1",
    senderId: "tenant-1",
    senderName: "Marie Dupont",
    senderRole: "tenant",
    body: "Thank you! When is the rent due each month?",
    createdAt: new Date("2024-12-11T15:30:00"),
    read: true,
  },
  {
    id: "msg-3",
    conversationId: "conv-1",
    senderId: "1",
    senderName: "John Landlord",
    senderRole: "landlord",
    body: "Rent is due on the 1st of each month. You can pay via mobile money or bank transfer.",
    createdAt: new Date("2024-12-12T10:00:00"),
    read: true,
  },
  {
    id: "msg-4",
    conversationId: "conv-1",
    senderId: "tenant-1",
    senderName: "Marie Dupont",
    senderRole: "tenant",
    body: "Thank you for the information!",
    createdAt: new Date("2024-12-15T10:30:00"),
    read: false,
  },
  {
    id: "msg-5",
    conversationId: "conv-2",
    senderId: "tenant-2",
    senderName: "Jean Kamga",
    senderRole: "tenant",
    body: "Hello, I have a question about the property.",
    createdAt: new Date("2024-12-13T11:00:00"),
    read: true,
  },
  {
    id: "msg-6",
    conversationId: "conv-2",
    senderId: "1",
    senderName: "John Landlord",
    senderRole: "landlord",
    body: "Of course! What would you like to know?",
    createdAt: new Date("2024-12-13T11:30:00"),
    read: true,
  },
  {
    id: "msg-7",
    conversationId: "conv-2",
    senderId: "tenant-2",
    senderName: "Jean Kamga",
    senderRole: "tenant",
    body: "When is the next rent due?",
    createdAt: new Date("2024-12-14T14:20:00"),
    read: true,
  },
];

// ============================================
// HELPER FUNCTIONS
// ============================================

const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Simulate network latency (50-150ms)
const simulateNetwork = () => delay(50 + Math.random() * 100);

// ============================================
// SERVICE IMPLEMENTATION
// ============================================

export const mockMessageService: MessageService = {
  async listConversations(userId: string): Promise<Conversation[]> {
    await simulateNetwork();

    return conversations
      .filter((c) => c.landlordId === userId || c.tenantId === userId)
      .sort((a, b) => {
        const dateA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const dateB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        return dateB - dateA; // Most recent first
      });
  },

  async getConversation(conversationId: string): Promise<Conversation | null> {
    await simulateNetwork();

    return conversations.find((c) => c.id === conversationId) || null;
  },

  async listMessages(conversationId: string): Promise<Message[]> {
    await simulateNetwork();

    return messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  },

  async sendMessage(params: SendMessageParams): Promise<Message> {
    await simulateNetwork();

    const newMessage: Message = {
      id: `msg-${generateId()}`,
      conversationId: params.conversationId,
      senderId: params.senderId,
      senderName: params.senderName,
      senderRole: params.senderRole,
      body: params.body,
      createdAt: new Date(),
      read: false,
    };

    messages.push(newMessage);

    // Update conversation
    const convIndex = conversations.findIndex((c) => c.id === params.conversationId);
    if (convIndex !== -1) {
      conversations[convIndex] = {
        ...conversations[convIndex],
        lastMessage: params.body,
        lastMessageAt: new Date(),
        updatedAt: new Date(),
        unreadCount: conversations[convIndex].unreadCount + 1,
      };
    }

    return newMessage;
  },

  async startConversation(params: StartConversationParams): Promise<Conversation> {
    await simulateNetwork();

    // Check if conversation already exists
    const existing = conversations.find(
      (c) => c.unitId === params.unitId && c.tenantId === params.tenantId
    );

    if (existing) {
      return existing;
    }

    // Create new conversation
    const newConversation: Conversation = {
      id: `conv-${generateId()}`,
      unitId: params.unitId,
      unitLabel: params.unitLabel,
      propertyId: params.propertyId,
      propertyName: params.propertyName,
      landlordId: params.landlordId,
      landlordName: params.landlordName,
      tenantId: params.tenantId,
      tenantName: params.tenantName,
      lastMessage: null,
      lastMessageAt: null,
      updatedAt: new Date(),
      createdAt: new Date(),
      tourCompleted: false,
      applyEnabled: false,
      unreadCount: 0,
    };

    conversations.push(newConversation);
    return newConversation;
  },

  async setTourCompleted(conversationId: string, completed: boolean): Promise<Conversation> {
    await simulateNetwork();

    const index = conversations.findIndex((c) => c.id === conversationId);
    if (index === -1) {
      throw new Error(`Conversation not found: ${conversationId}`);
    }

    conversations[index] = {
      ...conversations[index],
      tourCompleted: completed,
      applyEnabled: completed, // Apply enabled when tour is completed
      updatedAt: new Date(),
    };

    return conversations[index];
  },

  async markAsRead(conversationId: string, _userId: string): Promise<void> {
    await simulateNetwork();

    // Mark all messages in conversation as read
    messages = messages.map((m) => {
      if (m.conversationId === conversationId && !m.read) {
        return { ...m, read: true };
      }
      return m;
    });

    // Reset unread count
    const index = conversations.findIndex((c) => c.id === conversationId);
    if (index !== -1) {
      conversations[index] = {
        ...conversations[index],
        unreadCount: 0,
      };
    }
  },

  async getUnreadCount(userId: string): Promise<number> {
    await simulateNetwork();

    return conversations
      .filter((c) => c.landlordId === userId || c.tenantId === userId)
      .reduce((sum, c) => sum + c.unreadCount, 0);
  },

  async findConversation(unitId: string, tenantId: string): Promise<Conversation | null> {
    await simulateNetwork();

    return conversations.find(
      (c) => c.unitId === unitId && c.tenantId === tenantId
    ) || null;
  },
};

// ============================================
// TESTING UTILITIES (for development only)
// ============================================

export const mockTestUtils = {
  /** Reset store to initial state */
  reset: () => {
    conversations = [...conversations];
    messages = [...messages];
  },

  /** Get raw store for debugging */
  getStore: () => ({ conversations, messages }),

  /** Add a test conversation */
  addTestConversation: (conv: Conversation) => {
    conversations.push(conv);
  },

  /** Add a test message */
  addTestMessage: (msg: Message) => {
    messages.push(msg);
  },
};
