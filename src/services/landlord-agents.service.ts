/**
 * Landlord-Agents Service
 * Manages relationships between landlords and agents
 */

import { supabase } from '@/lib/supabase';

export interface LandlordAgent {
  id: string;
  landlord_id: string;
  agent_id: string;
  status: 'pending' | 'active' | 'revoked';
  invited_at: string;
  activated_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  landlord?: {
    id: string;
    full_name: string;
    email: string;
  };
  agent?: {
    id: string;
    full_name: string;
    email: string;
  };
}

export interface InviteAgentData {
  agentEmail: string;
}

/**
 * Get all agent relationships for a landlord
 */
export async function getLandlordAgents(landlordId: string): Promise<{ data: LandlordAgent[] | null; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('landlord_agents')
      .select(`
        *,
        agent:profiles!landlord_agents_agent_id_fkey(id, full_name, email)
      `)
      .eq('landlord_id', landlordId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return { data, error: null };
  } catch (err) {
    console.error('Error fetching landlord agents:', err);
    return { data: null, error: 'Failed to fetch agents' };
  }
}

/**
 * Get all landlord relationships for an agent
 */
export async function getAgentLandlords(agentId: string): Promise<{ data: LandlordAgent[] | null; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('landlord_agents')
      .select(`
        *,
        landlord:profiles!landlord_agents_landlord_id_fkey(id, full_name, email)
      `)
      .eq('agent_id', agentId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return { data, error: null };
  } catch (err) {
    console.error('Error fetching agent landlords:', err);
    return { data: null, error: 'Failed to fetch landlords' };
  }
}

/**
 * Invite an agent by email (landlord action)
 */
export async function inviteAgent(landlordId: string, agentEmail: string): Promise<{ data: LandlordAgent | null; error: string | null }> {
  try {
    // First, find the agent by email
    const { data: agentProfile, error: profileError } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('email', agentEmail.toLowerCase())
      .single();

    if (profileError || !agentProfile) {
      return { data: null, error: 'No agent found with this email. The agent must register first.' };
    }

    if (agentProfile.role !== 'agent') {
      return { data: null, error: 'This user is not registered as an agent.' };
    }

    // Check if relationship already exists
    const { data: existing } = await supabase
      .from('landlord_agents')
      .select('id, status')
      .eq('landlord_id', landlordId)
      .eq('agent_id', agentProfile.id)
      .single();

    if (existing) {
      if (existing.status === 'active') {
        return { data: null, error: 'This agent is already activated for your properties.' };
      }
      if (existing.status === 'pending') {
        return { data: null, error: 'An invitation is already pending for this agent.' };
      }
      // If revoked, reactivate
      const { data: updated, error: updateError } = await supabase
        .from('landlord_agents')
        .update({ status: 'pending', invited_at: new Date().toISOString() })
        .eq('id', existing.id)
        .select()
        .single();

      if (updateError) throw updateError;
      return { data: updated, error: null };
    }

    // Create new invitation
    const { data, error } = await supabase
      .from('landlord_agents')
      .insert({
        landlord_id: landlordId,
        agent_id: agentProfile.id,
        status: 'pending',
      })
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (err) {
    console.error('Error inviting agent:', err);
    return { data: null, error: 'Failed to invite agent' };
  }
}

/**
 * Accept an invitation (agent action)
 */
export async function acceptInvitation(invitationId: string, agentId: string): Promise<{ success: boolean; error: string | null }> {
  try {
    const { error } = await supabase
      .from('landlord_agents')
      .update({
        status: 'active',
        activated_at: new Date().toISOString(),
      })
      .eq('id', invitationId)
      .eq('agent_id', agentId)
      .eq('status', 'pending');

    if (error) throw error;
    return { success: true, error: null };
  } catch (err) {
    console.error('Error accepting invitation:', err);
    return { success: false, error: 'Failed to accept invitation' };
  }
}

/**
 * Decline an invitation (agent action)
 */
export async function declineInvitation(invitationId: string, agentId: string): Promise<{ success: boolean; error: string | null }> {
  try {
    const { error } = await supabase
      .from('landlord_agents')
      .delete()
      .eq('id', invitationId)
      .eq('agent_id', agentId)
      .eq('status', 'pending');

    if (error) throw error;
    return { success: true, error: null };
  } catch (err) {
    console.error('Error declining invitation:', err);
    return { success: false, error: 'Failed to decline invitation' };
  }
}

/**
 * Revoke an agent's access (landlord action)
 */
export async function revokeAgent(relationshipId: string, landlordId: string): Promise<{ success: boolean; error: string | null }> {
  try {
    const { error } = await supabase
      .from('landlord_agents')
      .update({ status: 'revoked' })
      .eq('id', relationshipId)
      .eq('landlord_id', landlordId);

    if (error) throw error;
    return { success: true, error: null };
  } catch (err) {
    console.error('Error revoking agent:', err);
    return { success: false, error: 'Failed to revoke agent access' };
  }
}

/**
 * Check if an agent is activated for any landlord
 */
export async function isAgentActivated(agentId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('landlord_agents')
      .select('id')
      .eq('agent_id', agentId)
      .eq('status', 'active')
      .limit(1);

    if (error) throw error;
    return (data?.length ?? 0) > 0;
  } catch (err) {
    console.error('Error checking agent activation:', err);
    return false;
  }
}

/**
 * Get pending invitations count for an agent
 */
export async function getPendingInvitationsCount(agentId: string): Promise<number> {
  try {
    const { count, error } = await supabase
      .from('landlord_agents')
      .select('id', { count: 'exact', head: true })
      .eq('agent_id', agentId)
      .eq('status', 'pending');

    if (error) throw error;
    return count ?? 0;
  } catch (err) {
    console.error('Error getting pending invitations count:', err);
    return 0;
  }
}
