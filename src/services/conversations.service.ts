/**
 * Conversations Service
 * Handles conversations between tenants and landlords
 *
 * RLS Rules:
 * - Tenants can see their own conversations
 * - Landlords can see conversations for their properties
 * - Agents can see conversations they are assigned to
 */

import { supabase, useMockData } from '@/lib/supabase';
import type { Conversation } from '@/lib/database.types';
import { safeGetItem, safeSetItem } from '@/lib/storage';

export interface CreateConversationData {
  property_id: string;
  unit_id: string;
  tenant_id: string;
  landlord_id: string;
  agent_id?: string;
}

export interface UpdateConversationData {
  agent_id?: string;
  tour_completed?: boolean;
  tour_completed_by?: string;
  tour_completed_at?: string;
}

// ============================================
// Mock Data Storage
// ============================================
const MOCK_CONVERSATIONS_KEY = 'rentsnova_conversations';

function getMockConversations(): Conversation[] {
  return safeGetItem<Conversation[]>(MOCK_CONVERSATIONS_KEY, []);
}

function saveMockConversations(conversations: Conversation[]): void {
  safeSetItem(MOCK_CONVERSATIONS_KEY, conversations);
}

// ============================================
// Conversations Service Implementation
// ============================================

class ConversationsService {
  /**
   * Create a new conversation (or return existing one for same unit + tenant)
   */
  async create(data: CreateConversationData): Promise<{ conversation: Conversation | null; error: string | null }> {
    if (useMockData) {
      const conversations = getMockConversations();

      // Check if conversation already exists
      const existing = conversations.find(
        c => c.unit_id === data.unit_id && c.tenant_id === data.tenant_id
      );

      if (existing) {
        return { conversation: existing, error: null };
      }

      const newConversation: Conversation = {
        id: `conv-${Date.now()}`,
        property_id: data.property_id,
        unit_id: data.unit_id,
        tenant_id: data.tenant_id,
        landlord_id: data.landlord_id,
        agent_id: data.agent_id,
        tour_completed: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      conversations.push(newConversation);
      saveMockConversations(conversations);
      return { conversation: newConversation, error: null };
    }

    // Check if conversation already exists
    const { data: existing } = await supabase
      .from('conversations')
      .select('*')
      .eq('unit_id', data.unit_id)
      .eq('tenant_id', data.tenant_id)
      .single();

    if (existing) {
      return { conversation: existing, error: null };
    }

    // Create new conversation
    const { data: conversation, error } = await supabase
      .from('conversations')
      .insert({
        property_id: data.property_id,
        unit_id: data.unit_id,
        tenant_id: data.tenant_id,
        landlord_id: data.landlord_id,
        agent_id: data.agent_id,
        tour_completed: false,
      })
      .select()
      .single();

    if (error) {
      return { conversation: null, error: error.message };
    }

    return { conversation, error: null };
  }

  /**
   * Get conversations for a user (tenant, landlord, or agent)
   * For landlords: filters out conversations they have left
   */
  async getByUser(userId: string, role: 'tenant' | 'landlord' | 'agent'): Promise<Conversation[]> {
    if (useMockData) {
      const conversations = getMockConversations();

      if (role === 'tenant') {
        return conversations.filter(c => c.tenant_id === userId);
      }
      if (role === 'landlord') {
        // Filter out conversations the landlord has left
        return conversations.filter(c => c.landlord_id === userId && !c.landlord_left);
      }
      return conversations.filter(c => c.agent_id === userId);
    }

    let query = supabase.from('conversations').select('*');

    if (role === 'tenant') {
      query = query.eq('tenant_id', userId);
    } else if (role === 'landlord') {
      query = query.eq('landlord_id', userId);
      // Filter out conversations the landlord has left
      query = query.or('landlord_left.is.null,landlord_left.eq.false');
    } else {
      query = query.eq('agent_id', userId);
    }

    const { data, error } = await query.order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching conversations:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get a single conversation by ID
   */
  async getById(conversationId: string): Promise<Conversation | null> {
    if (useMockData) {
      const conversations = getMockConversations();
      return conversations.find(c => c.id === conversationId) || null;
    }

    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
      .single();

    if (error) {
      console.error('Error fetching conversation:', error);
      return null;
    }

    return data;
  }

  /**
   * Update a conversation
   */
  async update(conversationId: string, updates: UpdateConversationData): Promise<{ error: string | null }> {
    if (useMockData) {
      const conversations = getMockConversations();
      const index = conversations.findIndex(c => c.id === conversationId);

      if (index === -1) {
        return { error: 'Conversation not found' };
      }

      conversations[index] = {
        ...conversations[index],
        ...updates,
        updated_at: new Date().toISOString(),
      };

      saveMockConversations(conversations);
      return { error: null };
    }

    const { error } = await supabase
      .from('conversations')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', conversationId);

    return { error: error?.message || null };
  }

  /**
   * Mark tour as completed
   */
  async completeTour(conversationId: string, completedBy: string): Promise<{ error: string | null }> {
    return this.update(conversationId, {
      tour_completed: true,
      tour_completed_by: completedBy,
      tour_completed_at: new Date().toISOString(),
    });
  }

  /**
   * Assign agent to conversation
   */
  async assignAgent(conversationId: string, agentId: string): Promise<{ error: string | null }> {
    return this.update(conversationId, { agent_id: agentId });
  }

  /**
   * Landlord leaves a conversation
   * Sets landlord_left to true so the conversation is hidden from their inbox
   * Tenant and agent can continue the conversation
   */
  async leaveConversation(conversationId: string, userId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const conversations = getMockConversations();
      const index = conversations.findIndex(c => c.id === conversationId);

      if (index === -1) {
        return { error: 'Conversation not found' };
      }

      // Check if user is the landlord
      if (conversations[index].landlord_id !== userId) {
        return { error: 'Only landlords can leave conversations' };
      }

      conversations[index] = {
        ...conversations[index],
        landlord_left: true,
        updated_at: new Date().toISOString(),
      };

      saveMockConversations(conversations);
      return { error: null };
    }

    // Verify user is the landlord
    const { data: conv } = await supabase
      .from('conversations')
      .select('landlord_id')
      .eq('id', conversationId)
      .single();

    if (!conv || conv.landlord_id !== userId) {
      return { error: 'Only landlords can leave conversations' };
    }

    const { error } = await supabase
      .from('conversations')
      .update({
        landlord_left: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', conversationId);

    return { error: error?.message || null };
  }

  /**
   * Get conversations that the landlord has left
   */
  async getLeftConversations(userId: string): Promise<Conversation[]> {
    if (useMockData) {
      const conversations = getMockConversations();
      return conversations.filter(c => c.landlord_id === userId && c.landlord_left === true);
    }

    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('landlord_id', userId)
      .eq('landlord_left', true)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching left conversations:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Landlord rejoins a conversation they previously left
   * Sets landlord_left to false so the conversation appears in their inbox again
   */
  async rejoinConversation(conversationId: string, userId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const conversations = getMockConversations();
      const index = conversations.findIndex(c => c.id === conversationId);

      if (index === -1) {
        return { error: 'Conversation not found' };
      }

      // Check if user is the landlord
      if (conversations[index].landlord_id !== userId) {
        return { error: 'Only landlords can rejoin conversations' };
      }

      conversations[index] = {
        ...conversations[index],
        landlord_left: false,
        updated_at: new Date().toISOString(),
      };

      saveMockConversations(conversations);
      return { error: null };
    }

    // Verify user is the landlord
    const { data: conv } = await supabase
      .from('conversations')
      .select('landlord_id')
      .eq('id', conversationId)
      .single();

    if (!conv || conv.landlord_id !== userId) {
      return { error: 'Only landlords can rejoin conversations' };
    }

    const { error } = await supabase
      .from('conversations')
      .update({
        landlord_left: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', conversationId);

    return { error: error?.message || null };
  }
}

export const conversationsService = new ConversationsService();
