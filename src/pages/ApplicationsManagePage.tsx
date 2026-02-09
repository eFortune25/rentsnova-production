import { useState, useEffect } from "react";
import {
  ClipboardList,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Building2,
  MapPin,
  Mail,
  Eye,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  FileText,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  getLandlordApplications,
  markTourCompleted,
  approveApplication,
  rejectApplication,
  getLandlordApplicationStats,
  type Application,
} from "@/services/applications.service";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { getLandlordLeases, type Lease } from "@/services/leases.service";

type FilterStatus = "all" | "tour_requested" | "tour_completed" | "application_submitted" | "approved" | "rejected";

function formatDate(dateString: string | null) {
  if (!dateString) return "N/A";
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatPrice(price: number) {
  return new Intl.NumberFormat("fr-FR").format(price);
}

function getStatusBadge(status: string) {
  const statusConfig: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
    tour_requested: {
      label: "Tour Requested",
      className: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
      icon: <Calendar className="h-3 w-3" />,
    },
    tour_scheduled: {
      label: "Tour Scheduled",
      className: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
      icon: <Calendar className="h-3 w-3" />,
    },
    tour_completed: {
      label: "Tour Completed",
      className: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    interested: {
      label: "Interested",
      className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
      icon: <Clock className="h-3 w-3" />,
    },
    application_submitted: {
      label: "Application Pending",
      className: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
      icon: <ClipboardList className="h-3 w-3" />,
    },
    approved: {
      label: "Approved",
      className: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    rejected: {
      label: "Rejected",
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
      icon: <XCircle className="h-3 w-3" />,
    },
    cancelled: {
      label: "Cancelled",
      className: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300",
      icon: <XCircle className="h-3 w-3" />,
    },
  };

  const config = statusConfig[status] || statusConfig.cancelled;
  return (
    <Badge variant="outline" className={cn("gap-1", config.className)}>
      {config.icon}
      {config.label}
    </Badge>
  );
}

function ApplicationCard({
  application,
  onMarkTourComplete,
  onApprove,
  onReject,
}: {
  application: Application;
  onMarkTourComplete: (id: string) => void;
  onApprove: (id: string, notes?: string) => void;
  onReject: (id: string, notes?: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showDecisionDialog, setShowDecisionDialog] = useState(false);
  const [decisionType, setDecisionType] = useState<"approve" | "reject">("approve");
  const [decisionNotes, setDecisionNotes] = useState("");

  const handleDecision = () => {
    if (decisionType === "approve") {
      onApprove(application.id, decisionNotes);
    } else {
      onReject(application.id, decisionNotes);
    }
    setShowDecisionDialog(false);
    setDecisionNotes("");
  };

  const canMarkTourComplete =
    application.status === "tour_requested" ||
    application.status === "tour_scheduled";

  const canMakeDecision = application.status === "application_submitted";

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex gap-4">
              <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center">
                <User className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">
                  {application.tenant?.full_name || "Unknown Tenant"}
                </CardTitle>
                <CardDescription className="flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  {application.tenant?.email || "No email"}
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {getStatusBadge(application.status)}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Property Info */}
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Building2 className="h-5 w-5 text-muted-foreground" />
            <div className="flex-1">
              <p className="font-medium">{application.unit?.label}</p>
              <p className="text-sm text-muted-foreground">
                {application.unit?.property?.name} - {application.unit?.property?.city}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-primary">
                {formatPrice(application.unit?.rent_amount || 0)} XAF
              </p>
              <p className="text-xs text-muted-foreground">/month</p>
            </div>
          </div>

          {/* Tour Info */}
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>Tour requested: {formatDate(application.tour_requested_at)}</span>
            </div>
            {application.tour_scheduled_date && (
              <span className="text-muted-foreground">
                Scheduled: {application.tour_scheduled_date} at {application.tour_scheduled_time}
              </span>
            )}
          </div>

          {/* Expanded Details */}
          {expanded && (
            <div className="space-y-4 pt-4 border-t">
              {/* Tour Message */}
              {application.tour_message && (
                <div>
                  <Label className="text-sm text-muted-foreground">Tour Message</Label>
                  <p className="mt-1 text-sm bg-muted/50 p-3 rounded-lg">
                    "{application.tour_message}"
                  </p>
                </div>
              )}

              {/* Application Data */}
              {application.application_data && (
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Application Details</Label>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Full Name:</span>
                      <p className="font-medium">{application.application_data.fullName}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Phone:</span>
                      <p className="font-medium">{application.application_data.phone}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">ID Number:</span>
                      <p className="font-medium">{application.application_data.idNumber}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Occupation:</span>
                      <p className="font-medium">{application.application_data.occupation}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Employer:</span>
                      <p className="font-medium">{application.application_data.employer}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Monthly Income:</span>
                      <p className="font-medium">{formatPrice(application.application_data.monthlyIncome)} XAF</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Move-in Date:</span>
                      <p className="font-medium">{application.application_data.moveInDate}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Emergency Contact:</span>
                      <p className="font-medium">{application.application_data.emergencyContact}</p>
                    </div>
                  </div>
                  {application.application_data.additionalNotes && (
                    <div>
                      <span className="text-muted-foreground text-sm">Additional Notes:</span>
                      <p className="text-sm mt-1">{application.application_data.additionalNotes}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Decision Notes */}
              {application.decision_notes && (
                <div>
                  <Label className="text-sm text-muted-foreground">Decision Notes</Label>
                  <p className="mt-1 text-sm bg-muted/50 p-3 rounded-lg">
                    {application.decision_notes}
                  </p>
                </div>
              )}

              {/* Timeline */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Timeline</Label>
                <div className="text-sm space-y-1 text-muted-foreground">
                  <p>Created: {formatDate(application.created_at)}</p>
                  {application.tour_completed_at && (
                    <p>Tour Completed: {formatDate(application.tour_completed_at)}</p>
                  )}
                  {application.want_to_apply_at && (
                    <p>Interest Expressed: {formatDate(application.want_to_apply_at)}</p>
                  )}
                  {application.application_submitted_at && (
                    <p>Application Submitted: {formatDate(application.application_submitted_at)}</p>
                  )}
                  {application.decision_at && (
                    <p>Decision Made: {formatDate(application.decision_at)}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2">
            {canMarkTourComplete && (
              <Button
                onClick={() => onMarkTourComplete(application.id)}
                className="gap-2"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Tour Completed
              </Button>
            )}

            {canMakeDecision && (
              <>
                <Button
                  onClick={() => {
                    setDecisionType("approve");
                    setShowDecisionDialog(true);
                  }}
                  className="gap-2 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    setDecisionType("reject");
                    setShowDecisionDialog(true);
                  }}
                  className="gap-2"
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </Button>
              </>
            )}

            {/* Create Lease Button - Shows after approval */}
            {application.decision === "approved" && (
              <Button
                asChild
                className="gap-2 bg-blue-600 hover:bg-blue-700"
              >
                <Link to={`/lease/create?applicationId=${application.id}`}>
                  <FileText className="h-4 w-4" />
                  Create Lease
                </Link>
              </Button>
            )}

            <Button variant="outline" size="icon" asChild>
              <Link to="/messages">
                <MessageSquare className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Decision Dialog */}
      <Dialog open={showDecisionDialog} onOpenChange={setShowDecisionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decisionType === "approve" ? "Approve Application" : "Reject Application"}
            </DialogTitle>
            <DialogDescription>
              {decisionType === "approve"
                ? "This will approve the tenant's application and notify them."
                : "This will reject the tenant's application and notify them."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea
                id="notes"
                placeholder={
                  decisionType === "approve"
                    ? "e.g., Welcome! Please proceed to sign the lease..."
                    : "e.g., Unfortunately, we've selected another applicant..."
                }
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDecisionDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleDecision}
              className={decisionType === "approve" ? "bg-green-600 hover:bg-green-700" : ""}
              variant={decisionType === "reject" ? "destructive" : "default"}
            >
              {decisionType === "approve" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ApplicationsManagePage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [pendingLeases, setPendingLeases] = useState<Lease[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    tourRequests: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterStatus>("all");

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [apps, statsData, leases] = await Promise.all([
        getLandlordApplications(),
        getLandlordApplicationStats(),
        getLandlordLeases(),
      ]);
      setApplications(apps);
      setStats(statsData);

      // Filter for leases pending landlord signature
      const pending = leases.filter(l => l.status === "pending_landlord_signature" || l.status === "TENANT_SIGNED");
      setPendingLeases(pending);
    } catch (err) {
      console.error("Error loading applications:", err);
      setError("Failed to load applications");
    } finally {
      setIsLoading(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: load once on mount
  useEffect(() => {
    loadData();

    // Subscribe to real-time updates for applications
    const channel = supabase
      .channel("landlord-applications")
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to all events (INSERT, UPDATE, DELETE)
          schema: "public",
          table: "applications",
        },
        (payload) => {
          console.log("Application updated in real-time:", payload);
          // Reload applications when any change occurs
          loadData();
        }
      )
      .subscribe();

    // Cleanup subscription on unmount
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleMarkTourComplete = async (id: string) => {
    try {
      await markTourCompleted(id);
      await loadData();
    } catch (err) {
      console.error("Error marking tour complete:", err);
    }
  };

  const handleApprove = async (id: string, notes?: string) => {
    try {
      await approveApplication(id, notes);
      await loadData();
    } catch (err) {
      console.error("Error approving application:", err);
    }
  };

  const handleReject = async (id: string, notes?: string) => {
    try {
      await rejectApplication(id, notes);
      await loadData();
    } catch (err) {
      console.error("Error rejecting application:", err);
    }
  };

  const filteredApplications = applications.filter((app) => {
    if (filter === "all") return true;
    return app.status === filter;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Applications</h1>
        <p className="text-muted-foreground">
          Manage tenant tour requests and rental applications
        </p>
      </div>

      {/* Pending Lease Signatures Alert */}
      {pendingLeases.length > 0 && (
        <Card className="border-yellow-500 bg-yellow-50 dark:bg-yellow-950">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-full bg-yellow-500 flex items-center justify-center flex-shrink-0">
                <FileText className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-yellow-900 dark:text-yellow-100 mb-1">
                  {pendingLeases.length} Lease{pendingLeases.length > 1 ? "s" : ""} Awaiting Your Signature
                </h3>
                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-4">
                  These tenants have signed their lease agreements. Please review and sign to activate the leases.
                </p>
                <div className="space-y-2">
                  {pendingLeases.map((lease) => (
                    <div
                      key={lease.id}
                      className="flex items-center justify-between p-3 bg-white dark:bg-gray-800 rounded-lg border border-yellow-200 dark:border-yellow-800"
                    >
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 dark:text-gray-100">
                          {lease.tenant?.full_name}
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {lease.unit?.label} at {lease.unit?.property?.name}
                        </p>
                      </div>
                      <Button asChild className="bg-yellow-600 hover:bg-yellow-700">
                        <Link to={`/lease/sign/${lease.id}`}>
                          <FileText className="h-4 w-4 mr-2" />
                          Review & Sign
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                <Calendar className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.tourRequests}</p>
                <p className="text-sm text-muted-foreground">Tour Requests</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-orange-100 dark:bg-orange-900 flex items-center justify-center">
                <Clock className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.pending}</p>
                <p className="text-sm text-muted-foreground">Pending Review</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.approved}</p>
                <p className="text-sm text-muted-foreground">Approved</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-red-100 dark:bg-red-900 flex items-center justify-center">
                <XCircle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.rejected}</p>
                <p className="text-sm text-muted-foreground">Rejected</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-4">
        <Label>Filter by status:</Label>
        <Select value={filter} onValueChange={(v) => setFilter(v as FilterStatus)}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Applications</SelectItem>
            <SelectItem value="tour_requested">Tour Requested</SelectItem>
            <SelectItem value="tour_completed">Tour Completed</SelectItem>
            <SelectItem value="application_submitted">Pending Review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Applications List */}
      {filteredApplications.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <ClipboardList className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Applications</h3>
            <p className="text-muted-foreground text-center max-w-sm">
              {filter === "all"
                ? "You don't have any tenant applications yet. Applications will appear here when tenants request tours."
                : "No applications match the selected filter."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredApplications.map((app) => (
            <ApplicationCard
              key={app.id}
              application={app}
              onMarkTourComplete={handleMarkTourComplete}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          ))}
        </div>
      )}
    </div>
  );
}
