import type React from "react";
import { createContext, useContext, useState, useCallback, useEffect } from "react";
import { useAuth } from "./AuthContext";
import { agentsService } from "@/services";
import type { AgentInvitation, AgentAssignment, AssignmentScope } from "@/lib/database.types";

interface Agent {
  id: string;
  email: string;
  name: string;
}

interface AgentContextType {
  // Invitations
  invitations: AgentInvitation[];
  isLoadingInvitations: boolean;
  inviteAgent: (email: string) => Promise<{ error: string | null }>;
  cancelInvitation: (invitationId: string) => Promise<{ error: string | null }>;

  // Assignments
  assignments: AgentAssignment[];
  isLoadingAssignments: boolean;
  assignAgent: (data: {
    agentId: string;
    scope: AssignmentScope;
    propertyId: string;
    unitId?: string;
    permissions?: {
      canPublish?: boolean;
      canMessage?: boolean;
      canMarkTour?: boolean;
      canViewApplications?: boolean;
    };
  }) => Promise<{ error: string | null }>;
  updateAssignment: (assignmentId: string, permissions: {
    canPublish?: boolean;
    canMessage?: boolean;
    canMarkTour?: boolean;
    canViewApplications?: boolean;
  }) => Promise<{ error: string | null }>;
  removeAssignment: (assignmentId: string) => Promise<{ error: string | null }>;

  // Agents list (accepted invitations)
  agents: Agent[];
  isLoadingAgents: boolean;

  // Refresh
  refreshData: () => Promise<void>;
}

const AgentContext = createContext<AgentContextType | undefined>(undefined);

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [invitations, setInvitations] = useState<AgentInvitation[]>([]);
  const [assignments, setAssignments] = useState<AgentAssignment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoadingInvitations, setIsLoadingInvitations] = useState(false);
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false);
  const [isLoadingAgents, setIsLoadingAgents] = useState(false);

  // Load invitations for landlords
  const loadInvitations = useCallback(async () => {
    if (!user || user.role !== "landlord") {
      setInvitations([]);
      return;
    }

    setIsLoadingInvitations(true);
    try {
      const data = await agentsService.getInvitationsByLandlord(user.id);
      setInvitations(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load invitations:", error);
      setInvitations([]);
    } finally {
      setIsLoadingInvitations(false);
    }
  }, [user]);

  // Load assignments
  const loadAssignments = useCallback(async () => {
    if (!user) {
      setAssignments([]);
      return;
    }

    setIsLoadingAssignments(true);
    try {
      let data: AgentAssignment[] = [];

      if (user.role === "landlord") {
        data = await agentsService.getAssignmentsByLandlord(user.id);
      } else if (user.role === "agent") {
        data = await agentsService.getAssignmentsByAgent(user.id);
      }

      setAssignments(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load assignments:", error);
      setAssignments([]);
    } finally {
      setIsLoadingAssignments(false);
    }
  }, [user]);

  // Load agents list for landlords
  const loadAgents = useCallback(async () => {
    if (!user || user.role !== "landlord") {
      setAgents([]);
      return;
    }

    setIsLoadingAgents(true);
    try {
      const data = await agentsService.getAgentsByLandlord(user.id);
      setAgents(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load agents:", error);
      setAgents([]);
    } finally {
      setIsLoadingAgents(false);
    }
  }, [user]);

  // Load all data when user changes
  // biome-ignore lint/correctness/useExhaustiveDependencies: we only want to reload when user changes
  useEffect(() => {
    loadInvitations();
    loadAssignments();
    loadAgents();
  }, [user?.id, user?.role]);

  // Invite a new agent
  const inviteAgent = useCallback(async (email: string): Promise<{ error: string | null }> => {
    if (!user || user.role !== "landlord") {
      return { error: "Only landlords can invite agents" };
    }

    const { invitation, error } = await agentsService.createInvitation({
      landlord_id: user.id,
      agent_email: email,
    });

    if (error) {
      return { error };
    }

    if (invitation) {
      setInvitations((prev) => [invitation, ...prev]);
    }

    return { error: null };
  }, [user]);

  // Cancel an invitation
  const cancelInvitation = useCallback(async (invitationId: string): Promise<{ error: string | null }> => {
    const { error } = await agentsService.cancelInvitation(invitationId);

    if (error) {
      return { error };
    }

    setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
    return { error: null };
  }, []);

  // Assign an agent to a property/unit
  const assignAgent = useCallback(async (data: {
    agentId: string;
    scope: AssignmentScope;
    propertyId: string;
    unitId?: string;
    permissions?: {
      canPublish?: boolean;
      canMessage?: boolean;
      canMarkTour?: boolean;
      canViewApplications?: boolean;
    };
  }): Promise<{ error: string | null }> => {
    if (!user || user.role !== "landlord") {
      return { error: "Only landlords can assign agents" };
    }

    const { assignment, error } = await agentsService.createAssignment({
      agent_id: data.agentId,
      landlord_id: user.id,
      scope: data.scope,
      property_id: data.propertyId,
      unit_id: data.unitId,
      can_publish: data.permissions?.canPublish ?? true,
      can_message: data.permissions?.canMessage ?? true,
      can_mark_tour: data.permissions?.canMarkTour ?? true,
      can_view_applications: data.permissions?.canViewApplications ?? true,
    });

    if (error) {
      return { error };
    }

    if (assignment) {
      setAssignments((prev) => [assignment, ...prev]);
    }

    return { error: null };
  }, [user]);

  // Update assignment permissions
  const updateAssignment = useCallback(async (assignmentId: string, permissions: {
    canPublish?: boolean;
    canMessage?: boolean;
    canMarkTour?: boolean;
    canViewApplications?: boolean;
  }): Promise<{ error: string | null }> => {
    const { error } = await agentsService.updateAssignment(assignmentId, {
      can_publish: permissions.canPublish,
      can_message: permissions.canMessage,
      can_mark_tour: permissions.canMarkTour,
      can_view_applications: permissions.canViewApplications,
    });

    if (error) {
      return { error };
    }

    setAssignments((prev) =>
      prev.map((a) =>
        a.id === assignmentId
          ? {
              ...a,
              can_publish: permissions.canPublish ?? a.can_publish,
              can_message: permissions.canMessage ?? a.can_message,
              can_mark_tour: permissions.canMarkTour ?? a.can_mark_tour,
              can_view_applications: permissions.canViewApplications ?? a.can_view_applications,
            }
          : a
      )
    );

    return { error: null };
  }, []);

  // Remove an assignment
  const removeAssignment = useCallback(async (assignmentId: string): Promise<{ error: string | null }> => {
    const { error } = await agentsService.deleteAssignment(assignmentId);

    if (error) {
      return { error };
    }

    setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
    return { error: null };
  }, []);

  // Refresh all data
  const refreshData = useCallback(async () => {
    await Promise.all([loadInvitations(), loadAssignments(), loadAgents()]);
  }, [loadInvitations, loadAssignments, loadAgents]);

  return (
    <AgentContext.Provider
      value={{
        invitations,
        isLoadingInvitations,
        inviteAgent,
        cancelInvitation,
        assignments,
        isLoadingAssignments,
        assignAgent,
        updateAssignment,
        removeAssignment,
        agents,
        isLoadingAgents,
        refreshData,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
}

export function useAgent() {
  const context = useContext(AgentContext);
  if (context === undefined) {
    throw new Error("useAgent must be used within an AgentProvider");
  }
  return context;
}
