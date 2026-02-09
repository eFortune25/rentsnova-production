import { useState, useEffect } from "react";
import {
  ClipboardList,
  Calendar,
  FileCheck,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronRight,
  Building2,
  MapPin,
  Loader2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import {
  getTenantApplications,
  expressInterest,
  submitApplication,
  cancelApplication,
  type Application,
  type ApplicationData,
} from "@/services/applications.service";

type StepStatus = "completed" | "current" | "upcoming" | "skipped";

interface Step {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  status: StepStatus;
  date?: string;
  action?: React.ReactNode;
}

function getStepStatus(app: Application): { steps: Step[]; currentStep: number } {
  const tourCompleted = !!app.tour_completed_at;
  const interested = app.want_to_apply;
  const submitted = !!app.application_submitted_at;
  const decided = app.decision === "approved" || app.decision === "rejected";

  const steps: Step[] = [
    {
      id: "tour",
      title: "Tour Scheduled",
      description: tourCompleted
        ? `Tour completed on ${new Date(app.tour_completed_at || "").toLocaleDateString()}`
        : app.tour_scheduled_date
        ? `Scheduled for ${app.tour_scheduled_date}`
        : "Waiting for landlord to confirm tour",
      icon: Calendar,
      status: tourCompleted ? "completed" : "current",
      date: app.tour_completed_at || app.tour_scheduled_date || undefined,
    },
    {
      id: "interest",
      title: "Express Interest",
      description: interested
        ? "You've expressed interest to apply"
        : "Let the landlord know you want to apply",
      icon: FileCheck,
      status: tourCompleted
        ? interested
          ? "completed"
          : "current"
        : "upcoming",
    },
    {
      id: "application",
      title: "Application Submitted",
      description: submitted
        ? `Submitted on ${new Date(app.application_submitted_at || "").toLocaleDateString()}`
        : "Complete and submit your application",
      icon: ClipboardList,
      status: interested
        ? submitted
          ? "completed"
          : "current"
        : "upcoming",
      date: app.application_submitted_at || undefined,
    },
    {
      id: "decision",
      title: "Decision",
      description:
        app.decision === "approved"
          ? "Congratulations! Your application was approved"
          : app.decision === "rejected"
          ? "Unfortunately, your application was not approved"
          : "Waiting for landlord's decision",
      icon:
        app.decision === "approved"
          ? CheckCircle2
          : app.decision === "rejected"
          ? XCircle
          : Clock,
      status: submitted
        ? decided
          ? "completed"
          : "current"
        : "upcoming",
      date: app.decision_at || undefined,
    },
  ];

  const currentStep = steps.findIndex((s) => s.status === "current");
  return { steps, currentStep: currentStep >= 0 ? currentStep : steps.length };
}

function StepIndicator({ step, isLast }: { step: Step; isLast: boolean }) {
  const statusColors = {
    completed: "bg-green-500 text-white",
    current: "bg-primary text-primary-foreground",
    upcoming: "bg-muted text-muted-foreground",
    skipped: "bg-muted text-muted-foreground",
  };

  const lineColors = {
    completed: "bg-green-500",
    current: "bg-muted",
    upcoming: "bg-muted",
    skipped: "bg-muted",
  };

  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <div
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full",
            statusColors[step.status]
          )}
        >
          <step.icon className="h-5 w-5" />
        </div>
        {!isLast && (
          <div
            className={cn("w-0.5 flex-1 min-h-[40px]", lineColors[step.status])}
          />
        )}
      </div>
      <div className="flex-1 pb-8">
        <div className="flex items-center gap-2">
          <h4 className="font-medium">{step.title}</h4>
          {step.status === "completed" && (
            <Badge variant="outline" className="text-green-600 border-green-600">
              Completed
            </Badge>
          )}
          {step.status === "current" && (
            <Badge className="bg-primary">In Progress</Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground mt-1">{step.description}</p>
        {step.action && <div className="mt-3">{step.action}</div>}
      </div>
    </div>
  );
}

function ApplicationCard({
  application,
  onExpressInterest,
  onSubmitApplication,
  onCancel,
}: {
  application: Application;
  onExpressInterest: (id: string) => Promise<void>;
  onSubmitApplication: (id: string, data: ApplicationData) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
}) {
  const { steps } = getStepStatus(application);
  const [expanded, setExpanded] = useState(true);
  const [showApplicationForm, setShowApplicationForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<ApplicationData>({
    fullName: "",
    email: "",
    phone: "",
    idNumber: "",
    occupation: "",
    employer: "",
    monthlyIncome: 0,
    moveInDate: "",
    emergencyContact: "",
    emergencyPhone: "",
    additionalNotes: "",
  });

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price);
  };

  const canExpressInterest =
    !!application.tour_completed_at &&
    !application.want_to_apply;

  const canSubmitApplication =
    application.want_to_apply &&
    !application.application_submitted_at;

  const handleExpressInterest = async () => {
    setIsSubmitting(true);
    await onExpressInterest(application.id);
    setIsSubmitting(false);
  };

  const handleSubmitApplication = async () => {
    setIsSubmitting(true);
    await onSubmitApplication(application.id, formData);
    setIsSubmitting(false);
    setShowApplicationForm(false);
  };

  const getDecisionBadge = () => {
    switch (application.decision) {
      case "approved":
        return (
          <Badge className="bg-green-500">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Approved
          </Badge>
        );
      case "rejected":
        return (
          <Badge variant="destructive">
            <XCircle className="h-3 w-3 mr-1" />
            Rejected
          </Badge>
        );
      case "pending":
        return (
          <Badge variant="secondary">
            <Clock className="h-3 w-3 mr-1" />
            Pending
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Card>
        <CardHeader
          className="cursor-pointer"
          onClick={() => setExpanded(!expanded)}
        >
          <div className="flex items-start justify-between">
            <div className="flex gap-4">
              <div className="h-16 w-16 bg-muted rounded-lg flex items-center justify-center">
                <Building2 className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <CardTitle className="text-lg">{application.unit?.label}</CardTitle>
                <CardDescription>{application.unit?.property?.name}</CardDescription>
                <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                  <MapPin className="h-3 w-3" />
                  {application.unit?.property?.city}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              {getDecisionBadge()}
              <span className="text-lg font-bold text-primary">
                {formatPrice(application.unit?.rent_amount || 0)} XAF
                <span className="text-sm font-normal text-muted-foreground">
                  /month
                </span>
              </span>
              <ChevronRight
                className={cn(
                  "h-5 w-5 text-muted-foreground transition-transform",
                  expanded && "rotate-90"
                )}
              />
            </div>
          </div>
        </CardHeader>
        {expanded && (
          <CardContent>
            <div className="border-t pt-6">
              <h3 className="font-semibold mb-4">Application Progress</h3>
              <div className="space-y-0">
                {steps.map((step, index) => (
                  <StepIndicator
                    key={step.id}
                    step={step}
                    isLast={index === steps.length - 1}
                  />
                ))}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 mt-4 pt-4 border-t">
                {canExpressInterest && (
                  <Button
                    onClick={handleExpressInterest}
                    disabled={isSubmitting}
                    className="gap-2"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileCheck className="h-4 w-4" />
                    )}
                    I Want to Apply
                  </Button>
                )}

                {canSubmitApplication && (
                  <Button
                    onClick={() => setShowApplicationForm(true)}
                    className="gap-2"
                  >
                    <ClipboardList className="h-4 w-4" />
                    Fill Application Form
                  </Button>
                )}

                {application.status !== "approved" &&
                 application.status !== "rejected" && (
                  <Button
                    variant="outline"
                    onClick={() => onCancel(application.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    Cancel Application
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Application Form Dialog */}
      <Dialog open={showApplicationForm} onOpenChange={setShowApplicationForm}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Rental Application Form</DialogTitle>
            <DialogDescription>
              Complete this form to submit your rental application for{" "}
              <strong>{application.unit?.label}</strong> at{" "}
              <strong>{application.unit?.property?.name}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name *</Label>
                <Input
                  id="fullName"
                  value={formData.fullName}
                  onChange={(e) =>
                    setFormData({ ...formData, fullName: e.target.value })
                  }
                  placeholder="John Doe"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="john@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number *</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                  placeholder="+237 6XX XXX XXX"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="idNumber">ID/Passport Number *</Label>
                <Input
                  id="idNumber"
                  value={formData.idNumber}
                  onChange={(e) =>
                    setFormData({ ...formData, idNumber: e.target.value })
                  }
                  placeholder="ID number"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="occupation">Occupation *</Label>
                <Input
                  id="occupation"
                  value={formData.occupation}
                  onChange={(e) =>
                    setFormData({ ...formData, occupation: e.target.value })
                  }
                  placeholder="e.g., Software Engineer"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employer">Employer *</Label>
                <Input
                  id="employer"
                  value={formData.employer}
                  onChange={(e) =>
                    setFormData({ ...formData, employer: e.target.value })
                  }
                  placeholder="Company name"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="monthlyIncome">Monthly Income (XAF) *</Label>
                <Input
                  id="monthlyIncome"
                  type="number"
                  value={formData.monthlyIncome || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      monthlyIncome: Number(e.target.value),
                    })
                  }
                  placeholder="e.g., 500000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="moveInDate">Preferred Move-in Date *</Label>
                <Input
                  id="moveInDate"
                  type="date"
                  value={formData.moveInDate}
                  onChange={(e) =>
                    setFormData({ ...formData, moveInDate: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="emergencyContact">Emergency Contact Name *</Label>
                <Input
                  id="emergencyContact"
                  value={formData.emergencyContact}
                  onChange={(e) =>
                    setFormData({ ...formData, emergencyContact: e.target.value })
                  }
                  placeholder="Contact name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergencyPhone">Emergency Contact Phone *</Label>
                <Input
                  id="emergencyPhone"
                  value={formData.emergencyPhone}
                  onChange={(e) =>
                    setFormData({ ...formData, emergencyPhone: e.target.value })
                  }
                  placeholder="+237 6XX XXX XXX"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="additionalNotes">Additional Notes</Label>
              <Textarea
                id="additionalNotes"
                value={formData.additionalNotes}
                onChange={(e) =>
                  setFormData({ ...formData, additionalNotes: e.target.value })
                }
                placeholder="Any additional information you'd like to share..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowApplicationForm(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitApplication}
              disabled={
                isSubmitting ||
                !formData.fullName ||
                !formData.email ||
                !formData.phone ||
                !formData.idNumber ||
                !formData.occupation ||
                !formData.employer ||
                !formData.monthlyIncome ||
                !formData.moveInDate ||
                !formData.emergencyContact ||
                !formData.emergencyPhone
              }
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <ClipboardList className="h-4 w-4 mr-2" />
              )}
              Submit Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ApplicationPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadApplications = async () => {
    try {
      setIsLoading(true);
      const data = await getTenantApplications();
      setApplications(data);
    } catch (err) {
      console.error("Error loading applications:", err);
      setError("Failed to load applications");
    } finally {
      setIsLoading(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: load once on mount
  useEffect(() => {
    loadApplications();

    // Subscribe to real-time updates for applications
    const channel = supabase
      .channel("tenant-applications")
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
          loadApplications();
        }
      )
      .subscribe();

    // Cleanup subscription on unmount
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleExpressInterest = async (id: string) => {
    await expressInterest(id);
    await loadApplications();
  };

  const handleSubmitApplication = async (id: string, data: ApplicationData) => {
    await submitApplication(id, data);
    await loadApplications();
  };

  const handleCancel = async (id: string) => {
    await cancelApplication(id);
    await loadApplications();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const activeApplications = applications.filter(
    (app) => app.status !== "cancelled"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Application</h1>
        <p className="text-muted-foreground">
          Track your rental application progress
        </p>
      </div>

      {activeApplications.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <ClipboardList className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Active Applications</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-sm">
              You haven't started any rental applications yet. Browse listings
              to find your next home and request a tour.
            </p>
            <Button asChild>
              <Link to="/listings">Browse Listings</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {activeApplications.map((app) => (
            <ApplicationCard
              key={app.id}
              application={app}
              onExpressInterest={handleExpressInterest}
              onSubmitApplication={handleSubmitApplication}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}

      {/* Info Card */}
      <Card className="bg-muted/50">
        <CardContent className="py-4">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div className="text-sm text-muted-foreground">
              <p className="font-medium text-foreground mb-1">
                How the application process works
              </p>
              <ol className="list-decimal list-inside space-y-1">
                <li>Request a tour from the Listings page</li>
                <li>Attend the tour (landlord marks as completed)</li>
                <li>Click "I Want to Apply" to express interest</li>
                <li>Fill and submit the application form</li>
                <li>Wait for the landlord's decision</li>
              </ol>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
