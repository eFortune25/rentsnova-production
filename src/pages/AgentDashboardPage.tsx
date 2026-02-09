import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Users,
  Mail,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Home,
  UserCheck,
  ArrowRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import { useProperty } from "@/context/PropertyContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  getAgentLandlords,
  acceptInvitation,
  declineInvitation,
  type LandlordAgent
} from "@/services/landlord-agents.service";

export function AgentDashboardPage() {
  const { user } = useAuth();
  const { properties, units, isLoading: isLoadingProperties, refreshData } = useProperty();
  const { t } = useLanguage();
  const [landlordRelations, setLandlordRelations] = useState<LandlordAgent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRelations = useCallback(async () => {
    if (!user) return;

    setIsLoading(true);
    setError(null);

    const { data, error: fetchError } = await getAgentLandlords(user.id);

    if (fetchError) {
      setError(fetchError);
    } else {
      setLandlordRelations(data || []);
    }

    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    loadRelations();
  }, [loadRelations]);

  const handleAccept = async (invitationId: string) => {
    if (!user) return;

    setActionLoading(invitationId);
    const { success, error: acceptError } = await acceptInvitation(invitationId, user.id);

    if (success) {
      await loadRelations();
      // Refresh properties after accepting invitation
      await refreshData();
    } else {
      setError(acceptError || "Failed to accept invitation");
    }

    setActionLoading(null);
  };

  const handleDecline = async (invitationId: string) => {
    if (!user) return;

    setActionLoading(invitationId);
    const { success, error: declineError } = await declineInvitation(invitationId, user.id);

    if (success) {
      await loadRelations();
    } else {
      setError(declineError || "Failed to decline invitation");
    }

    setActionLoading(null);
  };

  // Separate pending and active relations
  const pendingInvitations = landlordRelations.filter(r => r.status === 'pending');
  const activeLandlords = landlordRelations.filter(r => r.status === 'active');
  const hasNoActivation = activeLandlords.length === 0 && pendingInvitations.length === 0;

  if (user?.role !== "agent") {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">This page is only for agents.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Agent Dashboard</h1>
        <p className="text-muted-foreground">
          Manage your landlord relationships and property access
        </p>
      </div>

      {error && (
        <div className="p-4 bg-destructive/10 text-destructive rounded-lg flex items-center gap-2">
          <AlertCircle className="h-5 w-5" />
          <span>{error}</span>
        </div>
      )}

      {/* Welcome message for new agents */}
      {hasNoActivation && !isLoading && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-orange-100 flex items-center justify-center mx-auto">
                <Home className="h-8 w-8 text-orange-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-orange-900">Welcome to RentsNova!</h3>
                <p className="text-sm text-orange-700 mt-2 max-w-md mx-auto">
                  Your account is ready. To start managing properties, a landlord needs to
                  invite you. Share your email address with landlords you work with so they
                  can send you an invitation.
                </p>
              </div>
              <div className="pt-2">
                <Badge variant="outline" className="bg-white text-orange-700 border-orange-300">
                  <Mail className="h-3 w-3 mr-1" />
                  {user?.email}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Pending Invitations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-orange-500" />
              Pending Invitations
            </CardTitle>
            <CardDescription>
              Invitations from landlords waiting for your response
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="animate-pulse flex gap-3 p-4 border rounded-lg">
                    <div className="w-10 h-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-1/2" />
                      <div className="h-3 bg-muted rounded w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : pendingInvitations.length === 0 ? (
              <div className="text-center py-8">
                <Clock className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No pending invitations</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Landlords can invite you by email
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingInvitations.map((invitation) => (
                  <div key={invitation.id} className="p-4 border rounded-lg bg-yellow-50/50 border-yellow-200">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-yellow-700" />
                        </div>
                        <div>
                          <p className="font-medium">
                            {invitation.landlord?.full_name || "Unknown Landlord"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {invitation.landlord?.email}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Invited {new Date(invitation.invited_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                        <Clock className="h-3 w-3 mr-1" />
                        Pending
                      </Badge>
                    </div>
                    <div className="flex gap-2 mt-4">
                      <Button
                        size="sm"
                        onClick={() => handleAccept(invitation.id)}
                        disabled={actionLoading === invitation.id}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDecline(invitation.id)}
                        disabled={actionLoading === invitation.id}
                        className="text-red-600 border-red-200 hover:bg-red-50"
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Decline
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Active Landlords */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-green-500" />
              Active Landlords
            </CardTitle>
            <CardDescription>
              Landlords who have activated your access
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="animate-pulse flex gap-3 p-4 border rounded-lg">
                    <div className="w-10 h-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-1/2" />
                      <div className="h-3 bg-muted rounded w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : activeLandlords.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No active landlords yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Accept an invitation to start managing properties
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeLandlords.map((relation) => (
                  <div key={relation.id} className="p-4 border rounded-lg bg-green-50/50 border-green-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-green-700" />
                        </div>
                        <div>
                          <p className="font-medium">
                            {relation.landlord?.full_name || "Unknown Landlord"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {relation.landlord?.email}
                          </p>
                          {relation.activated_at && (
                            <p className="text-xs text-green-600 mt-1">
                              Active since {new Date(relation.activated_at).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      </div>
                      <Badge variant="secondary" className="bg-green-100 text-green-800">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Active
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Stats Summary */}
      {activeLandlords.length > 0 && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-orange-600">{activeLandlords.length}</div>
                  <p className="text-sm text-muted-foreground mt-1">Active Landlords</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-yellow-600">{pendingInvitations.length}</div>
                  <p className="text-sm text-muted-foreground mt-1">Pending Invitations</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-600">
                    {isLoadingProperties ? "..." : properties.length}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Properties Managed</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600">
                    {isLoadingProperties ? "..." : units.length}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Units Managed</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          {properties.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  Your Properties
                </CardTitle>
                <CardDescription>
                  Properties you can manage for your landlords
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {properties.slice(0, 3).map((property) => (
                    <div key={property.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{property.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {property.city}, {property.country}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline">
                        {units.filter(u => u.propertyId === property.id).length} units
                      </Badge>
                    </div>
                  ))}
                </div>
                {properties.length > 3 && (
                  <div className="mt-4 text-center">
                    <Link to="/properties">
                      <Button variant="outline" className="gap-2">
                        View all {properties.length} properties
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                )}
                {properties.length <= 3 && properties.length > 0 && (
                  <div className="mt-4 text-center">
                    <Link to="/properties">
                      <Button variant="outline" className="gap-2">
                        Manage Properties
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
