import { useState, useEffect, useCallback } from "react";
import { UserPlus, Users, Building2, Mail, Clock, CheckCircle, XCircle, Trash2, Settings, AlertCircle, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useAgent } from "@/context/AgentContext";
import { useProperty } from "@/context/PropertyContext";
import { useLanguage } from "@/context/LanguageContext";
import type { AssignmentScope } from "@/lib/database.types";
import {
  getLandlordAgents,
  inviteAgent as inviteLandlordAgent,
  revokeAgent,
  type LandlordAgent,
} from "@/services/landlord-agents.service";

export function AgentsPage() {
  const { user } = useAuth();
  const {
    invitations,
    agents,
    assignments,
    isLoadingInvitations,
    isLoadingAgents,
    inviteAgent,
    cancelInvitation,
    assignAgent,
    removeAssignment,
  } = useAgent();
  const { properties, units, isLoading: isLoadingProperties } = useProperty();
  const { t } = useLanguage();

  // New landlord-agents state
  const [landlordAgents, setLandlordAgents] = useState<LandlordAgent[]>([]);
  const [isLoadingLandlordAgents, setIsLoadingLandlordAgents] = useState(false);
  const [landlordAgentsError, setLandlordAgentsError] = useState<string | null>(null);

  // Safe access with defaults
  const safeInvitations = Array.isArray(invitations) ? invitations.filter(Boolean) : [];
  const safeAgents = Array.isArray(agents) ? agents.filter(Boolean) : [];
  const safeAssignments = Array.isArray(assignments) ? assignments.filter(Boolean) : [];
  const safeProperties = Array.isArray(properties) ? properties.filter(Boolean) : [];
  const safeUnits = Array.isArray(units) ? units.filter(Boolean) : [];

  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Assignment form state
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [selectedScope, setSelectedScope] = useState<AssignmentScope>("property");
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [assignError, setAssignError] = useState("");

  // Load landlord agents
  const loadLandlordAgents = useCallback(async () => {
    if (!user || user.role !== "landlord") return;

    setIsLoadingLandlordAgents(true);
    setLandlordAgentsError(null);

    const { data, error } = await getLandlordAgents(user.id);

    if (error) {
      setLandlordAgentsError(error);
    } else {
      setLandlordAgents(data || []);
    }

    setIsLoadingLandlordAgents(false);
  }, [user]);

  useEffect(() => {
    loadLandlordAgents();
  }, [loadLandlordAgents]);

  // Filter landlord agents by status
  const pendingLandlordAgents = landlordAgents.filter(a => a.status === 'pending');
  const activeLandlordAgents = landlordAgents.filter(a => a.status === 'active');
  const revokedLandlordAgents = landlordAgents.filter(a => a.status === 'revoked');

  // Only landlords can access this page
  if (user?.role !== "landlord") {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Only landlords can manage agents.</p>
      </div>
    );
  }

  const handleInviteAgent = async () => {
    if (!inviteEmail) {
      setInviteError("Please enter an email address");
      return;
    }

    setIsSubmitting(true);
    setInviteError("");

    // Use the new landlord-agents service
    const { data, error } = await inviteLandlordAgent(user.id, inviteEmail);

    if (error) {
      setInviteError(error);
    } else {
      setInviteEmail("");
      setIsInviteDialogOpen(false);
      await loadLandlordAgents();
    }

    setIsSubmitting(false);
  };

  const handleRevokeAgent = async (relationshipId: string) => {
    const { success, error } = await revokeAgent(relationshipId, user.id);

    if (success) {
      await loadLandlordAgents();
    } else {
      setLandlordAgentsError(error || "Failed to revoke agent");
    }
  };

  const handleAssignAgent = async () => {
    if (!selectedAgentId || !selectedPropertyId) {
      setAssignError("Please select an agent and property");
      return;
    }

    if (selectedScope === "unit" && !selectedUnitId) {
      setAssignError("Please select a unit");
      return;
    }

    setIsSubmitting(true);
    setAssignError("");

    const { error } = await assignAgent({
      agentId: selectedAgentId,
      scope: selectedScope,
      propertyId: selectedPropertyId,
      unitId: selectedScope === "unit" ? selectedUnitId : undefined,
    });

    if (error) {
      setAssignError(error);
    } else {
      setSelectedAgentId("");
      setSelectedPropertyId("");
      setSelectedUnitId("");
      setIsAssignDialogOpen(false);
    }

    setIsSubmitting(false);
  };

  const handleCancelInvitation = async (invitationId: string) => {
    await cancelInvitation(invitationId);
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    await removeAssignment(assignmentId);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
      case "active":
      case "accepted":
        return <Badge variant="secondary" className="bg-green-100 text-green-800"><CheckCircle className="h-3 w-3 mr-1" />Active</Badge>;
      case "declined":
        return <Badge variant="secondary" className="bg-red-100 text-red-800"><XCircle className="h-3 w-3 mr-1" />Declined</Badge>;
      case "revoked":
        return <Badge variant="secondary" className="bg-gray-100 text-gray-800"><UserX className="h-3 w-3 mr-1" />Revoked</Badge>;
      case "expired":
        return <Badge variant="secondary" className="bg-gray-100 text-gray-800">Expired</Badge>;
      default:
        return null;
    }
  };

  const propertyUnits = selectedPropertyId
    ? safeUnits.filter(u => u?.propertyId === selectedPropertyId)
    : [];

  // Combine all available agents for assignment
  const allAvailableAgents = [
    ...safeAgents,
    ...activeLandlordAgents.map(la => ({
      id: la.agent_id,
      name: la.agent?.full_name || "Unknown",
      email: la.agent?.email || "",
    })),
  ].filter((agent, index, self) =>
    index === self.findIndex(a => a.id === agent.id)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Agent Management</h1>
          <p className="text-muted-foreground">
            Invite agents to help manage your properties
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" disabled={allAvailableAgents.length === 0}>
                <Settings className="h-4 w-4 mr-2" />
                Assign Agent
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Assign Agent to Property/Unit</DialogTitle>
                <DialogDescription>
                  Assign an agent to manage a specific property or unit.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                {assignError && (
                  <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
                    {assignError}
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Agent</Label>
                  <Select value={selectedAgentId} onValueChange={setSelectedAgentId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select an agent" />
                    </SelectTrigger>
                    <SelectContent>
                      {allAvailableAgents.map((agent) => (
                        <SelectItem key={agent.id} value={agent.id}>
                          {agent.name} ({agent.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Scope</Label>
                  <Select value={selectedScope} onValueChange={(v) => setSelectedScope(v as AssignmentScope)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="property">Entire Property</SelectItem>
                      <SelectItem value="unit">Specific Unit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Property</Label>
                  <Select value={selectedPropertyId} onValueChange={(v) => {
                    setSelectedPropertyId(v);
                    setSelectedUnitId("");
                  }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a property" />
                    </SelectTrigger>
                    <SelectContent>
                      {safeProperties.map((property) => (
                        <SelectItem key={property.id} value={property.id}>
                          {property.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {selectedScope === "unit" && selectedPropertyId && (
                  <div className="space-y-2">
                    <Label>Unit</Label>
                    <Select value={selectedUnitId} onValueChange={setSelectedUnitId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a unit" />
                      </SelectTrigger>
                      <SelectContent>
                        {propertyUnits.map((unit) => (
                          <SelectItem key={unit.id} value={unit.id}>
                            {unit.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAssignAgent} disabled={isSubmitting}>
                  {isSubmitting ? "Assigning..." : "Assign Agent"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <UserPlus className="h-4 w-4 mr-2" />
                Invite Agent
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite a Registered Agent</DialogTitle>
                <DialogDescription>
                  Enter the email address of a registered agent. They must have already
                  created an agent account on RentsNova.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                {inviteError && (
                  <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    {inviteError}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="agentEmail">Agent Email</Label>
                  <Input
                    id="agentEmail"
                    type="email"
                    placeholder="agent@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    The agent must first sign up at RentsNova as an agent.
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsInviteDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleInviteAgent} disabled={isSubmitting}>
                  {isSubmitting ? "Sending..." : "Send Invitation"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {landlordAgentsError && (
        <div className="p-4 bg-destructive/10 text-destructive rounded-lg flex items-center gap-2">
          <AlertCircle className="h-5 w-5" />
          <span>{landlordAgentsError}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Active Agents */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-green-500" />
              Active Agents
            </CardTitle>
            <CardDescription>
              Agents who have accepted your invitation
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingLandlordAgents ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="animate-pulse flex gap-3 p-3 border rounded-lg">
                    <div className="w-10 h-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-1/2" />
                      <div className="h-3 bg-muted rounded w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : activeLandlordAgents.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No active agents yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Invite agents to help manage your properties
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeLandlordAgents.map((relation) => (
                  <div key={relation.id} className="flex items-center justify-between p-3 border rounded-lg bg-green-50/50 border-green-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                        <Users className="h-5 w-5 text-green-700" />
                      </div>
                      <div>
                        <p className="font-medium">{relation.agent?.full_name || "Unknown"}</p>
                        <p className="text-sm text-muted-foreground">{relation.agent?.email}</p>
                        {relation.activated_at && (
                          <p className="text-xs text-green-600">
                            Active since {new Date(relation.activated_at).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRevokeAgent(relation.id)}
                      title="Revoke access"
                    >
                      <UserX className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Invitations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-yellow-500" />
              Pending Invitations
            </CardTitle>
            <CardDescription>
              Invitations waiting for agent response
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingLandlordAgents ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="animate-pulse flex gap-3 p-3 border rounded-lg">
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-1/2" />
                      <div className="h-3 bg-muted rounded w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : pendingLandlordAgents.length === 0 ? (
              <div className="text-center py-8">
                <Mail className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No pending invitations</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingLandlordAgents.map((relation) => (
                  <div key={relation.id} className="flex items-center justify-between p-3 border rounded-lg bg-yellow-50/50 border-yellow-200">
                    <div>
                      <p className="font-medium">{relation.agent?.full_name || relation.agent?.email}</p>
                      <p className="text-sm text-muted-foreground">{relation.agent?.email}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {getStatusBadge(relation.status)}
                        <span className="text-xs text-muted-foreground">
                          Sent {new Date(relation.invited_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRevokeAgent(relation.id)}
                      title="Cancel invitation"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Assignments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Agent Assignments
          </CardTitle>
          <CardDescription>
            Properties and units assigned to agents
          </CardDescription>
        </CardHeader>
        <CardContent>
          {safeAssignments.length === 0 ? (
            <div className="text-center py-8">
              <Building2 className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No assignments yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Assign agents to properties or units to get started
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {safeAssignments.map((assignment) => {
                const agent = allAvailableAgents.find(a => a?.id === assignment?.agent_id);
                const property = safeProperties.find(p => p?.id === assignment?.property_id);
                const unit = assignment?.unit_id
                  ? safeUnits.find(u => u?.id === assignment.unit_id)
                  : null;

                return (
                  <div key={assignment.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{agent?.name || "Unknown Agent"}</p>
                        <p className="text-sm text-muted-foreground">
                          {property?.name || "Unknown Property"}
                          {unit && ` - ${unit.label}`}
                        </p>
                        <div className="flex gap-1 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {assignment.scope === "property" ? "All Units" : "Single Unit"}
                          </Badge>
                          {assignment.can_publish && <Badge variant="secondary" className="text-xs">Publish</Badge>}
                          {assignment.can_message && <Badge variant="secondary" className="text-xs">Message</Badge>}
                          {assignment.can_mark_tour && <Badge variant="secondary" className="text-xs">Tours</Badge>}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveAssignment(assignment.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
