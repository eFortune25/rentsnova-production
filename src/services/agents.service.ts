/**
 * Agents Service
 * Handles agent invitations and assignments
 *
 * CRITICAL: Agents can ONLY be created via landlord invitation
 * No agent self-registration is allowed
 *
 * RLS Rules:
 * - Only landlords can create invitations
 * - Only the invited email can accept
 * - Landlords can manage assignments for their agents
 * - Agents can view their own assignments
 */

import { supabase, useMockData } from '@/lib/supabase';
import type { AgentInvitation, AgentAssignment, AssignmentScope, InvitationStatus } from '@/lib/database.types';
import { safeGetItem, safeSetItem } from '@/lib/storage';

export interface CreateInvitationData {
  landlord_id: string;
  agent_email: string;
}

export interface CreateAssignmentData {
  agent_id: string;
  landlord_id: string;
  scope: AssignmentScope;
  property_id: string;
  unit_id?: string; // Required if scope is 'unit'
  can_publish?: boolean;
  can_message?: boolean;
  can_mark_tour?: boolean;
  can_view_applications?: boolean;
}

export interface UpdateAssignmentData {
  can_publish?: boolean;
  can_message?: boolean;
  can_mark_tour?: boolean;
  can_view_applications?: boolean;
}

// ============================================
// Mock Data Storage
// ============================================
const MOCK_INVITATIONS_KEY = 'rentsnova_agent_invitations';
const MOCK_ASSIGNMENTS_KEY = 'rentsnova_agent_assignments';

function getMockInvitations(): AgentInvitation[] {
  return safeGetItem<AgentInvitation[]>(MOCK_INVITATIONS_KEY, []);
}

function saveMockInvitations(invitations: AgentInvitation[]): void {
  safeSetItem(MOCK_INVITATIONS_KEY, invitations);
}

function getMockAssignments(): AgentAssignment[] {
  return safeGetItem<AgentAssignment[]>(MOCK_ASSIGNMENTS_KEY, []);
}

function saveMockAssignments(assignments: AgentAssignment[]): void {
  safeSetItem(MOCK_ASSIGNMENTS_KEY, assignments);
}

// ============================================
// Agents Service Implementation
// ============================================

class AgentsService {
  // ============================================
  // Invitations
  // ============================================

  /**
   * Create an agent invitation
   * Only landlords can invite agents
   */
  async createInvitation(data: CreateInvitationData): Promise<{ invitation: AgentInvitation | null; error: string | null }> {
    if (useMockData) {
      const invitations = getMockInvitations();

      // Check for existing pending invitation
      const existing = invitations.find(
        i => i.agent_email === data.agent_email &&
        i.landlord_id === data.landlord_id &&
        i.status === 'pending'
      );
      if (existing) {
        return { invitation: null, error: 'An invitation is already pending for this email' };
      }

      const newInvitation: AgentInvitation = {
        id: `inv-${Date.now()}`,
        landlord_id: data.landlord_id,
        agent_email: data.agent_email,
        status: 'pending',
        invited_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
      };
      invitations.push(newInvitation);
      saveMockInvitations(invitations);
      return { invitation: newInvitation, error: null };
    }

    const { data: invitation, error } = await supabase
      .from('agent_invitations')
      .insert({
        landlord_id: data.landlord_id,
        agent_email: data.agent_email,
        status: 'pending',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .select()
      .single();

    if (error) {
      return { invitation: null, error: error.message };
    }

    return { invitation, error: null };
  }

  /**
   * Get invitations by landlord
   */
  async getInvitationsByLandlord(landlordId: string): Promise<AgentInvitation[]> {
    if (useMockData) {
      const invitations = getMockInvitations();
      return invitations.filter(i => i.landlord_id === landlordId);
    }

    const { data, error } = await supabase
      .from('agent_invitations')
      .select('*')
      .eq('landlord_id', landlordId)
      .order('invited_at', { ascending: false });

    if (error) {
      console.error('Error fetching invitations:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get pending invitation by email (for agent to accept)
   */
  async getInvitationByEmail(email: string): Promise<AgentInvitation | null> {
    if (useMockData) {
      const invitations = getMockInvitations();
      return invitations.find(i => i.agent_email === email && i.status === 'pending') || null;
    }

    const { data, error } = await supabase
      .from('agent_invitations')
      .select('*')
      .eq('agent_email', email)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .single();

    if (error) {
      return null;
    }

    return data;
  }

  /**
   * Get invitation by ID
   */
  async getInvitationById(invitationId: string): Promise<AgentInvitation | null> {
    if (useMockData) {
      const invitations = getMockInvitations();
      return invitations.find(i => i.id === invitationId) || null;
    }

    const { data, error } = await supabase
      .from('agent_invitations')
      .select('*')
      .eq('id', invitationId)
      .single();

    if (error) {
      return null;
    }

    return data;
  }

  /**
   * Update invitation status
   */
  async updateInvitationStatus(
    invitationId: string,
    status: InvitationStatus,
    agentId?: string
  ): Promise<{ error: string | null }> {
    if (useMockData) {
      const invitations = getMockInvitations();
      const index = invitations.findIndex(i => i.id === invitationId);
      if (index === -1) {
        return { error: 'Invitation not found' };
      }
      invitations[index] = {
        ...invitations[index],
        status,
        agent_id: agentId,
        responded_at: new Date().toISOString(),
      };
      saveMockInvitations(invitations);
      return { error: null };
    }

    const { error } = await supabase
      .from('agent_invitations')
      .update({
        status,
        agent_id: agentId,
        responded_at: new Date().toISOString(),
      })
      .eq('id', invitationId);

    return { error: error?.message || null };
  }

  /**
   * Cancel an invitation
   */
  async cancelInvitation(invitationId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const invitations = getMockInvitations();
      const filtered = invitations.filter(i => i.id !== invitationId);
      saveMockInvitations(filtered);
      return { error: null };
    }

    const { error } = await supabase
      .from('agent_invitations')
      .delete()
      .eq('id', invitationId);

    return { error: error?.message || null };
  }

  // ============================================
  // Assignments
  // ============================================

  /**
   * Create an agent assignment
   * Only landlords can assign agents to properties/units
   */
  async createAssignment(data: CreateAssignmentData): Promise<{ assignment: AgentAssignment | null; error: string | null }> {
    // Validate: unit_id required if scope is 'unit'
    if (data.scope === 'unit' && !data.unit_id) {
      return { assignment: null, error: 'Unit ID is required for unit-level assignment' };
    }

    if (useMockData) {
      const assignments = getMockAssignments();

      // Check for duplicate assignment
      const existing = assignments.find(a =>
        a.agent_id === data.agent_id &&
        a.property_id === data.property_id &&
        (data.scope === 'property' || a.unit_id === data.unit_id)
      );
      if (existing) {
        return { assignment: null, error: 'Agent is already assigned to this property/unit' };
      }

      const newAssignment: AgentAssignment = {
        id: `assign-${Date.now()}`,
        agent_id: data.agent_id,
        landlord_id: data.landlord_id,
        scope: data.scope,
        property_id: data.property_id,
        unit_id: data.unit_id,
        can_publish: data.can_publish ?? true,
        can_message: data.can_message ?? true,
        can_mark_tour: data.can_mark_tour ?? true,
        can_view_applications: data.can_view_applications ?? true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      assignments.push(newAssignment);
      saveMockAssignments(assignments);
      return { assignment: newAssignment, error: null };
    }

    const { data: assignment, error } = await supabase
      .from('agent_assignments')
      .insert({
        agent_id: data.agent_id,
        landlord_id: data.landlord_id,
        scope: data.scope,
        property_id: data.property_id,
        unit_id: data.unit_id,
        can_publish: data.can_publish ?? true,
        can_message: data.can_message ?? true,
        can_mark_tour: data.can_mark_tour ?? true,
        can_view_applications: data.can_view_applications ?? true,
      })
      .select()
      .single();

    if (error) {
      return { assignment: null, error: error.message };
    }

    return { assignment, error: null };
  }

  /**
   * Get assignments by landlord
   */
  async getAssignmentsByLandlord(landlordId: string): Promise<AgentAssignment[]> {
    if (useMockData) {
      const assignments = getMockAssignments();
      return assignments.filter(a => a.landlord_id === landlordId);
    }

    const { data, error } = await supabase
      .from('agent_assignments')
      .select('*')
      .eq('landlord_id', landlordId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching assignments:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get assignments by agent
   */
  async getAssignmentsByAgent(agentId: string): Promise<AgentAssignment[]> {
    if (useMockData) {
      const assignments = getMockAssignments();
      return assignments.filter(a => a.agent_id === agentId);
    }

    const { data, error } = await supabase
      .from('agent_assignments')
      .select('*')
      .eq('agent_id', agentId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching assignments:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get assignments for a property
   */
  async getAssignmentsByProperty(propertyId: string): Promise<AgentAssignment[]> {
    if (useMockData) {
      const assignments = getMockAssignments();
      return assignments.filter(a => a.property_id === propertyId);
    }

    const { data, error } = await supabase
      .from('agent_assignments')
      .select('*')
      .eq('property_id', propertyId);

    if (error) {
      console.error('Error fetching assignments:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get assignment for a specific unit
   */
  async getAssignmentByUnit(unitId: string): Promise<AgentAssignment | null> {
    if (useMockData) {
      const assignments = getMockAssignments();
      // First check for unit-level assignment
      const unitAssignment = assignments.find(a => a.scope === 'unit' && a.unit_id === unitId);
      if (unitAssignment) return unitAssignment;

      // Fall back to property-level assignment
      const units = JSON.parse(localStorage.getItem('rentsnova_units') || '[]');
      const unit = units.find((u: { id: string }) => u.id === unitId);
      if (!unit) return null;

      return assignments.find(a => a.scope === 'property' && a.property_id === unit.property_id) || null;
    }

    // First check for unit-level assignment
    const { data: unitAssignment } = await supabase
      .from('agent_assignments')
      .select('*')
      .eq('scope', 'unit')
      .eq('unit_id', unitId)
      .single();

    if (unitAssignment) return unitAssignment;

    // Get the unit's property
    const { data: unit } = await supabase
      .from('units')
      .select('property_id')
      .eq('id', unitId)
      .single();

    if (!unit) return null;

    // Check for property-level assignment
    const { data: propertyAssignment } = await supabase
      .from('agent_assignments')
      .select('*')
      .eq('scope', 'property')
      .eq('property_id', unit.property_id)
      .single();

    return propertyAssignment || null;
  }

  /**
   * Update an assignment
   */
  async updateAssignment(assignmentId: string, data: UpdateAssignmentData): Promise<{ error: string | null }> {
    if (useMockData) {
      const assignments = getMockAssignments();
      const index = assignments.findIndex(a => a.id === assignmentId);
      if (index === -1) {
        return { error: 'Assignment not found' };
      }
      assignments[index] = {
        ...assignments[index],
        ...data,
        updated_at: new Date().toISOString(),
      };
      saveMockAssignments(assignments);
      return { error: null };
    }

    const { error } = await supabase
      .from('agent_assignments')
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq('id', assignmentId);

    return { error: error?.message || null };
  }

  /**
   * Delete an assignment
   */
  async deleteAssignment(assignmentId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const assignments = getMockAssignments();
      const filtered = assignments.filter(a => a.id !== assignmentId);
      saveMockAssignments(filtered);
      return { error: null };
    }

    const { error } = await supabase
      .from('agent_assignments')
      .delete()
      .eq('id', assignmentId);

    return { error: error?.message || null };
  }

  /**
   * Check if an agent has specific permission on a unit
   */
  async checkPermission(
    agentId: string,
    unitId: string,
    permission: 'can_publish' | 'can_message' | 'can_mark_tour' | 'can_view_applications'
  ): Promise<boolean> {
    const assignment = await this.getAssignmentByUnit(unitId);
    if (!assignment || assignment.agent_id !== agentId) {
      return false;
    }
    return assignment[permission];
  }

  /**
   * Get all agents for a landlord (via accepted invitations)
   */
  async getAgentsByLandlord(landlordId: string): Promise<{ id: string; email: string; name: string }[]> {
    if (useMockData) {
      const invitations = getMockInvitations();
      const acceptedInvitations = invitations.filter(
        i => i.landlord_id === landlordId && i.status === 'accepted' && i.agent_id
      );

      const profiles = JSON.parse(localStorage.getItem('rentsnova_profiles') || '[]');

      return acceptedInvitations
        .filter(inv => inv.agent_id) // Filter out any without agent_id
        .map(inv => {
          const profile = profiles.find((p: { id: string }) => p.id === inv.agent_id);
          return {
            id: inv.agent_id as string,
            email: inv.agent_email,
            name: profile?.full_name || inv.agent_email,
          };
        });
    }

    // Get accepted invitations with agent profiles
    const { data: invitations } = await supabase
      .from('agent_invitations')
      .select('agent_id, agent_email')
      .eq('landlord_id', landlordId)
      .eq('status', 'accepted')
      .not('agent_id', 'is', null);

    if (!invitations || invitations.length === 0) {
      return [];
    }

    const agentIds = invitations
      .filter(i => i.agent_id)
      .map(i => i.agent_id as string);

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', agentIds);

    return invitations
      .filter(inv => inv.agent_id)
      .map(inv => {
        const profile = profiles?.find(p => p.id === inv.agent_id);
        return {
          id: inv.agent_id as string,
          email: inv.agent_email,
          name: profile?.full_name || inv.agent_email,
        };
      });
  }
}

export const agentsService = new AgentsService();
