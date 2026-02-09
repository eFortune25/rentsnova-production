import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  FileText,
  Calendar,
  DollarSign,
  User,
  Building2,
  MapPin,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Mail,
  Phone,
  Home,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import {
  getLeaseById,
  type Lease,
} from "@/services/leases.service";
import { downloadSignedLease } from "@/services/pdf.service";
import { toast } from "sonner";

function formatDate(dateString: string | null) {
  if (!dateString) return "N/A";
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatPrice(price: number) {
  return new Intl.NumberFormat("fr-FR").format(price);
}

function getStatusBadge(status: string) {
  const statusConfig: Record<string, { label: string; className: string }> = {
    draft: {
      label: "Draft",
      className: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    },
    pending_tenant_signature: {
      label: "Pending Tenant Signature",
      className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
    },
    pending_landlord_signature: {
      label: "Pending Your Signature",
      className: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
    },
    active: {
      label: "Active",
      className: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
    },
    termination_notice: {
      label: "Ending Soon",
      className: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
    },
    completed: {
      label: "Completed",
      className: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    },
    cancelled: {
      label: "Cancelled",
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
  };

  const config = statusConfig[status] || {
    label: status,
    className: "bg-gray-100 text-gray-700",
  };

  return <Badge className={config.className}>{config.label}</Badge>;
}

export function LeaseDetailPage() {
  const { leaseId } = useParams<{ leaseId: string }>();
  const navigate = useNavigate();

  const [lease, setLease] = useState<Lease | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (leaseId) {
      loadLease();
    }
  }, [leaseId]);

  const loadLease = async () => {
    if (!leaseId) return;

    try {
      setIsLoading(true);
      const data = await getLeaseById(leaseId);
      setLease(data);
    } catch (err) {
      console.error("Error loading lease:", err);
      setError("Failed to load lease details");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !lease) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="h-12 w-12 text-destructive mb-4" />
          <h3 className="text-lg font-medium mb-2">Error Loading Lease</h3>
          <p className="text-muted-foreground text-center mb-4 max-w-sm">
            {error || "Lease not found"}
          </p>
          <Button onClick={() => navigate("/leases")}>Back to Leases</Button>
        </CardContent>
      </Card>
    );
  }

  const daysRemaining = lease.end_date
    ? Math.ceil((new Date(lease.end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate("/leases")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">Lease Details</h1>
          <p className="text-muted-foreground">
            {lease.unit?.property?.name} - {lease.unit?.label}
          </p>
        </div>
        {getStatusBadge(lease.status)}
      </div>

      {/* Actions for pending signature */}
      {(lease.status === "pending_landlord_signature" || lease.status === "TENANT_SIGNED") && (
        <Card className="border-yellow-500 bg-yellow-50 dark:bg-yellow-950">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-full bg-yellow-500 flex items-center justify-center flex-shrink-0">
                <FileText className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-yellow-900 dark:text-yellow-100 mb-1">
                  Lease Awaiting Your Signature
                </h3>
                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-4">
                  The tenant has signed this lease. Please review and sign to activate it.
                </p>
                <Button asChild className="bg-yellow-600 hover:bg-yellow-700">
                  <Link to={`/lease/sign/${lease.id}`}>
                    <FileText className="h-4 w-4 mr-2" />
                    Sign Lease Now
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Property & Unit Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Property Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Property</p>
                  <p className="font-medium">{lease.unit?.property?.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Unit</p>
                  <p className="font-medium">{lease.unit?.label}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Location</p>
                  <div className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                    <p className="font-medium">{lease.unit?.property?.city}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tenant Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Tenant Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-lg">{lease.tenant?.full_name}</p>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" />
                    {lease.tenant?.email}
                  </div>
                </div>
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {lease.tenant_signed_at ? (
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-gray-400" />
                  )}
                  <span className={cn(
                    "text-sm font-medium",
                    lease.tenant_signed_at ? "text-green-600" : "text-muted-foreground"
                  )}>
                    {lease.tenant_signed_at
                      ? `Signed on ${formatDate(lease.tenant_signed_at)}`
                      : "Not signed yet"
                    }
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Lease Terms */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Lease Terms
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Start Date</p>
                  <p className="font-medium">{formatDate(lease.start_date)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">End Date</p>
                  <p className="font-medium">
                    {lease.end_date ? formatDate(lease.end_date) : "Month-to-Month"}
                  </p>
                </div>
              </div>

              {daysRemaining !== null && (lease.status === "active" || lease.status === "FULLY_SIGNED") && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground">Days Remaining</p>
                    <p className={cn(
                      "text-2xl font-bold",
                      daysRemaining <= 30 ? "text-orange-600" : "text-green-600"
                    )}>
                      {daysRemaining} days
                    </p>
                  </div>
                </>
              )}

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Monthly Rent</p>
                  <p className="text-2xl font-bold text-primary">
                    {formatPrice(lease.monthly_rent)} XAF
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Security Deposit</p>
                  <p className="text-2xl font-bold">
                    {formatPrice(lease.security_deposit)} XAF
                  </p>
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Due Day</p>
                  <p className="font-medium">{lease.due_day} of month</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Late Fee</p>
                  <p className="font-medium">{formatPrice(lease.late_fee_amount)} XAF</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Grace Period</p>
                  <p className="font-medium">{lease.late_fee_grace_days} days</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Additional Terms */}
          <Card>
            <CardHeader>
              <CardTitle>Additional Terms</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-2">Utilities Included</p>
                <div className="flex flex-wrap gap-2">
                  {lease.utilities_included?.water && (
                    <Badge variant="secondary">Water</Badge>
                  )}
                  {lease.utilities_included?.electricity && (
                    <Badge variant="secondary">Electricity</Badge>
                  )}
                  {lease.utilities_included?.internet && (
                    <Badge variant="secondary">Internet</Badge>
                  )}
                  {lease.utilities_included?.gas && (
                    <Badge variant="secondary">Gas</Badge>
                  )}
                  {!Object.values(lease.utilities_included || {}).some(v => v) && (
                    <span className="text-sm text-muted-foreground">None</span>
                  )}
                </div>
              </div>

              {lease.pet_policy && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Pet Policy</p>
                    <p className="text-sm">{lease.pet_policy}</p>
                  </div>
                </>
              )}

              {lease.parking_spaces > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Parking</p>
                    <p className="text-sm">{lease.parking_spaces} space(s) included</p>
                  </div>
                </>
              )}

              {lease.special_terms && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Special Terms</p>
                    <p className="text-sm whitespace-pre-wrap">{lease.special_terms}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Lease Documents */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Lease Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Signed Lease (Always available if both parties signed) */}
              {(lease.status === "active" || lease.status === "FULLY_SIGNED" || lease.status === "completed" || (lease.tenant_signed_at && lease.landlord_signed_at)) && (
                <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-8 w-8 text-green-600" />
                    <div>
                      <p className="font-medium text-green-900 dark:text-green-100">
                        Signed Lease Agreement
                      </p>
                      <p className="text-sm text-green-700 dark:text-green-300">
                        Fully executed with all signatures
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-green-600 text-green-600 hover:bg-green-100 dark:hover:bg-green-900"
                    onClick={async () => {
                      try {
                        await downloadSignedLease(lease);
                        toast.success("Signed lease downloaded successfully");
                      } catch (error) {
                        toast.error("Failed to download signed lease");
                      }
                    }}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download Signed
                  </Button>
                </div>
              )}

              {/* Original Template */}
              {lease.lease_document_url && (
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <FileText className="h-8 w-8 text-primary" />
                    <div>
                      <p className="font-medium">Original Lease Template</p>
                      <p className="text-sm text-muted-foreground">
                        Unsigned version
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(lease.lease_document_url || "", "_blank")}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
              )}

              {/* No documents message */}
              {!lease.lease_document_url && !lease.tenant_signed_at && !lease.landlord_signed_at && (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No lease documents available yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(lease.status === "pending_landlord_signature" || lease.status === "TENANT_SIGNED") && (
                <Button asChild className="w-full">
                  <Link to={`/lease/sign/${lease.id}`}>
                    <FileText className="h-4 w-4 mr-2" />
                    Sign Lease
                  </Link>
                </Button>
              )}

              <Button asChild variant="outline" className="w-full">
                <Link to="/messages">
                  <Mail className="h-4 w-4 mr-2" />
                  Message Tenant
                </Link>
              </Button>

              <Button asChild variant="outline" className="w-full">
                <Link to={`/properties/${lease.property_id}`}>
                  <Home className="h-4 w-4 mr-2" />
                  View Property
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Signature Status */}
          <Card>
            <CardHeader>
              <CardTitle>Signature Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <span className="text-sm font-medium">Tenant</span>
                {lease.tenant_signed_at ? (
                  <div className="flex items-center gap-2 text-green-600">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-sm">Signed</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-gray-400">
                    <AlertCircle className="h-4 w-4" />
                    <span className="text-sm">Pending</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <span className="text-sm font-medium">Landlord (You)</span>
                {lease.landlord_signed_at ? (
                  <div className="flex items-center gap-2 text-green-600">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-sm">Signed</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-gray-400">
                    <AlertCircle className="h-4 w-4" />
                    <span className="text-sm">Pending</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Lease Status */}
          <Card>
            <CardHeader>
              <CardTitle>Lease Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-muted-foreground">Current Status</p>
                <div className="mt-2">
                  {getStatusBadge(lease.status)}
                </div>
              </div>

              <Separator />

              <div>
                <p className="text-sm text-muted-foreground">Created On</p>
                <p className="font-medium">{formatDate(lease.created_at)}</p>
              </div>

              {lease.updated_at && lease.updated_at !== lease.created_at && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground">Last Updated</p>
                    <p className="font-medium">{formatDate(lease.updated_at)}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
