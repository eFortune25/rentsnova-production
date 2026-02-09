/**
 * Messages Service
 * Handles messages within conversations
 *
 * RLS Rules:
 * - Users can only see messages in conversations they're part of
 * - Users can only send messages in their conversations
 */

import { supabase, useMockData } from '@/lib/supabase';
import type { Message, UserRole } from '@/lib/database.types';
import { safeGetItem, safeSetItem } from '@/lib/storage';

export interface CreateMessageData {
  conversation_id: string;
  sender_id: string;
  sender_role: UserRole;
  body: string;
}

// ============================================
// Mock Data Storage
// ============================================
const MOCK_MESSAGES_KEY = 'rentsnova_messages';

function getMockMessages(): Message[] {
  return safeGetItem<Message[]>(MOCK_MESSAGES_KEY, []);
}

function saveMockMessages(messages: Message[]): void {
  safeSetItem(MOCK_MESSAGES_KEY, messages);
}

// ============================================
// Messages Service Implementation
// ============================================

class MessagesService {
  /**
   * Send a message in a conversation
   */
  async send(data: CreateMessageData): Promise<{ message: Message | null; error: string | null }> {
    if (useMockData) {
      const messages = getMockMessages();

      const newMessage: Message = {
        id: `msg-${Date.now()}`,
        conversation_id: data.conversation_id,
        sender_id: data.sender_id,
        sender_role: data.sender_role,
        body: data.body,
        created_at: new Date().toISOString(),
      };

      messages.push(newMessage);
      saveMockMessages(messages);

      // Update conversation's updated_at
      const conversations = JSON.parse(localStorage.getItem('rentsnova_conversations') || '[]');
      const convIndex = conversations.findIndex((c: { id: string }) => c.id === data.conversation_id);
      if (convIndex !== -1) {
        conversations[convIndex].updated_at = new Date().toISOString();
        localStorage.setItem('rentsnova_conversations', JSON.stringify(conversations));
      }

      return { message: newMessage, error: null };
    }

    const { data: message, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: data.conversation_id,
        sender_id: data.sender_id,
        sender_role: data.sender_role,
        body: data.body,
      })
      .select()
      .single();

    if (error) {
      return { message: null, error: error.message };
    }

    // Update conversation's updated_at
    await supabase
      .from('conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', data.conversation_id);

    return { message, error: null };
  }

  /**
   * Get all messages in a conversation
   */
  async getByConversation(conversationId: string): Promise<Message[]> {
    if (useMockData) {
      const messages = getMockMessages();
      return messages
        .filter(m => m.conversation_id === conversationId)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    }

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching messages:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Mark a message as read
   */
  async markAsRead(messageId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const messages = getMockMessages();
      const index = messages.findIndex(m => m.id === messageId);

      if (index === -1) {
        return { error: 'Message not found' };
      }

      messages[index].read_at = new Date().toISOString();
      saveMockMessages(messages);
      return { error: null };
    }

    const { error } = await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('id', messageId);

    return { error: error?.message || null };
  }

  /**
   * Get unread message count for a user
   */
  async getUnreadCount(userId: string): Promise<number> {
    if (useMockData) {
      const messages = getMockMessages();
      const conversations = JSON.parse(localStorage.getItem('rentsnova_conversations') || '[]');

      // Get all conversation IDs where user is involved
      const userConversationIds = conversations
        .filter((c: { tenant_id: string; landlord_id: string; agent_id?: string }) =>
          c.tenant_id === userId || c.landlord_id === userId || c.agent_id === userId
        )
        .map((c: { id: string }) => c.id);

      // Count unread messages in those conversations (not sent by user)
      return messages.filter(m =>
        userConversationIds.includes(m.conversation_id) &&
        m.sender_id !== userId &&
        !m.read_at
      ).length;
    }

    // Get conversations for user
    const { data: conversations } = await supabase
      .from('conversations')
      .select('id')
      .or(`tenant_id.eq.${userId},landlord_id.eq.${userId},agent_id.eq.${userId}`);

    if (!conversations || conversations.length === 0) {
      return 0;
    }

    const conversationIds = conversations.map(c => c.id);

    // Count unread messages
    const { count } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .in('conversation_id', conversationIds)
      .neq('sender_id', userId)
      .is('read_at', null);

    return count || 0;
  }

  /**
   * Subscribe to new messages in a conversation (real-time)
   */
  subscribeToConversation(conversationId: string, onMessage: (message: Message) => void) {
    if (useMockData) {
      // Mock mode doesn't support real-time
      return { unsubscribe: () => {} };
    }

    const channel = supabase
      .channel(`conversation:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          onMessage(payload.new as Message);
        }
      )
      .subscribe();

    return {
      unsubscribe: () => {
        supabase.removeChannel(channel);
      },
    };
  }
}

export const messagesService = new MessagesService();
