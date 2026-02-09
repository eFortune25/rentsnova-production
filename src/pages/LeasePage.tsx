import { useState, useEffect } from "react";
import {
  FileText,
  Download,
  Upload,
  Calendar,
  DollarSign,
  Clock,
  CheckCircle2,
  AlertCircle,
  File,
  Trash2,
  Eye,
  Building2,
  MapPin,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { getTenantActiveLease, getTenantLeases, type Lease } from "@/services/leases.service";
import { downloadSignedLease } from "@/services/pdf.service";
import { toast } from "sonner";

// Lease interface is imported from the service

function formatDate(dateString: string) {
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
    active: { label: "Active", className: "bg-green-500" },
    FULLY_SIGNED: { label: "Active", className: "bg-green-500" },
    pending_tenant_signature: { label: "Pending Signature", className: "bg-yellow-500" },
    SENT_TO_TENANT: { label: "Pending Signature", className: "bg-yellow-500" },
    pending_landlord_signature: { label: "Awaiting Landlord", className: "bg-blue-500" },
    TENANT_SIGNED: { label: "Awaiting Landlord", className: "bg-blue-500" },
    draft: { label: "Draft", className: "bg-gray-500" },
    DRAFT: { label: "Draft", className: "bg-gray-500" },
    completed: { label: "Completed", className: "bg-gray-500" },
    expired: { label: "Expired", className: "bg-red-500" },
    cancelled: { label: "Cancelled", className: "bg-red-500" },
    termination_notice: { label: "Ending Soon", className: "bg-orange-500" },
    renewal_pending: { label: "Renewal Pending", className: "bg-blue-500" },
  };

  const config = statusConfig[status] || { label: status, className: "bg-gray-500" };
  return <Badge className={config.className}>{config.label}</Badge>;
}

function getDaysRemaining(endDate: string) {
  const end = new Date(endDate);
  const now = new Date();
  const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

function LeaseTermsCard({ lease }: { lease: Lease }) {
  const daysRemaining = lease.end_date ? getDaysRemaining(lease.end_date) : null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Lease Terms</CardTitle>
          {getStatusBadge(lease.status)}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-start gap-3">
            <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm text-muted-foreground">Start Date</p>
              <p className="font-medium">{formatDate(lease.start_date)}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm text-muted-foreground">End Date</p>
              <p className="font-medium">
                {lease.end_date ? formatDate(lease.end_date) : "Month-to-Month"}
              </p>
            </div>
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-start gap-3">
            <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm text-muted-foreground">Monthly Rent</p>
              <p className="font-medium text-primary">
                {formatPrice(lease.monthly_rent)} XAF
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm text-muted-foreground">Security Deposit</p>
              <p className="font-medium">{formatPrice(lease.security_deposit)} XAF</p>
            </div>
          </div>
        </div>

        <Separator />

        <div className="flex items-start gap-3">
          <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div>
            <p className="text-sm text-muted-foreground">Rent Due Day</p>
            <p className="font-medium">
              {lease.due_day}
              {lease.due_day === 1
                ? "st"
                : lease.due_day === 2
                ? "nd"
                : lease.due_day === 3
                ? "rd"
                : "th"}{" "}
              of each month
            </p>
          </div>
        </div>

        {(lease.status === "active" || lease.status === "FULLY_SIGNED") && daysRemaining && daysRemaining <= 60 && (
          <div className="flex items-center gap-2 p-3 bg-yellow-50 dark:bg-yellow-950 rounded-lg">
            <AlertCircle className="h-5 w-5 text-yellow-600" />
            <p className="text-sm text-yellow-700 dark:text-yellow-400">
              Your lease expires in {daysRemaining} days
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DocumentsCard({ lease }: { lease: Lease }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Documents</CardTitle>
            <CardDescription>
              Lease agreement and related files
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* Signed Lease (Always available if lease is active or completed) */}
          {(lease.status === "active" || lease.status === "FULLY_SIGNED" || lease.status === "completed" || lease.tenant_signed_at) && (
            <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <div>
                  <p className="font-medium text-sm text-green-900 dark:text-green-100">
                    Signed Lease Agreement
                  </p>
                  <p className="text-xs text-green-700 dark:text-green-300">
                    Includes all signatures and terms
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
                Download Signed Lease
              </Button>
            </div>
          )}

          {/* Original Template (if uploaded) */}
          {lease.lease_document_url && (
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-blue-500" />
                <div>
                  <p className="font-medium text-sm">Original Lease Template</p>
                  <p className="text-xs text-muted-foreground">
                    Unsigned version uploaded by landlord
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => {
                    if (lease.lease_document_url) {
                      window.open(lease.lease_document_url, "_blank");
                    }
                  }}
                >
                  <Eye className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => {
                    if (lease.lease_document_url) {
                      const link = document.createElement("a");
                      link.href = lease.lease_document_url;
                      link.download = "Lease_Template.pdf";
                      link.click();
                    }
                  }}
                >
                  <Download className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* No documents message */}
          {!lease.lease_document_url && !lease.tenant_signed_at && (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No lease document available yet</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function PropertyCard({ lease }: { lease: Lease }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Property Details</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex gap-4">
          <div className="h-20 w-20 bg-muted rounded-lg flex items-center justify-center flex-shrink-0">
            <Building2 className="h-10 w-10 text-muted-foreground" />
          </div>
          <div className="space-y-2">
            <div>
              <p className="font-semibold">{lease.unit?.label || "Unit"}</p>
              <p className="text-sm text-muted-foreground">
                {lease.unit?.property?.name || "Property"}
              </p>
            </div>
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              {lease.unit?.property?.city || "City"}
            </div>
          </div>
        </div>

        <Separator className="my-4" />

        <div>
          <p className="text-sm text-muted-foreground mb-2">Landlord Contact</p>
          <div className="space-y-1">
            <p className="font-medium">Landlord</p>
            <p className="text-sm text-muted-foreground">Contact via Messages</p>
          </div>
        </div>

        <Button variant="outline" className="w-full mt-4" asChild>
          <Link to="/messages">Message Landlord</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

export function LeasePage() {
  const [leases, setLeases] = useState<Lease[]>([]);
  const [activeLease, setActiveLease] = useState<Lease | null>(null);
  const [pendingLease, setPendingLease] = useState<Lease | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadLeases();
  }, []);

  const loadLeases = async () => {
    try {
      setIsLoading(true);
      const data = await getTenantLeases();
      setLeases(data);

      console.log("=== LEASE DEBUG INFO ===");
      console.log("Total leases loaded:", data.length);
      console.log("Lease details:", data.map(l => ({
        id: l.id,
        status: l.status,
        unit: l.unit?.label,
        start_date: l.start_date,
        tenant_signed_at: l.tenant_signed_at,
        landlord_signed_at: l.landlord_signed_at
      })));

      // Find pending signature lease (highest priority)
      const pending = data.find(l => {
        const normalizedStatus = l.status?.trim()?.toLowerCase();
        return normalizedStatus === "pending_tenant_signature" ||
               normalizedStatus === "sent_to_tenant";
      });
      setPendingLease(pending || null);
      console.log("Pending lease found:", pending ? `Yes (${pending.id})` : "No");

      // Find active lease (or signed lease awaiting landlord signature)
      // Check for both old and new status values
      const active = data.find(l => {
        const activeStatuses = [
          "active", // Old status
          "FULLY_SIGNED", // New status for fully signed
          "TENANT_SIGNED", // Tenant signed, awaiting landlord
          "pending_landlord_signature", // Old status for awaiting landlord
        ];
        // Normalize status (trim whitespace and check case-insensitively)
        const normalizedStatus = l.status?.trim();
        const isActiveStatus = activeStatuses.some(s =>
          s.toLowerCase() === normalizedStatus?.toLowerCase()
        );
        console.log(`  - Lease ${l.id} (status: "${l.status}"): ${isActiveStatus ? "✓ ACTIVE" : "✗ not active"}`);
        return isActiveStatus;
      });
      setActiveLease(active || null);
      console.log("Active lease found:", active ? `Yes (${active.id}, status: ${active.status})` : "No");
      console.log("=== END DEBUG INFO ===");
    } catch (err) {
      console.error("Error loading leases:", err);
      setError("Failed to load leases");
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

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="h-12 w-12 text-destructive mb-4" />
          <h3 className="text-lg font-medium mb-2">Error Loading Lease</h3>
          <p className="text-muted-foreground text-center mb-4 max-w-sm">
            {error}
          </p>
          <Button onClick={loadLeases}>Try Again</Button>
        </CardContent>
      </Card>
    );
  }

  // Show the most relevant lease: pending signature > active
  const displayLease = pendingLease || activeLease;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Lease</h1>
        <p className="text-muted-foreground">
          View your lease details and documents
        </p>
      </div>

      {/* Pending Signature Alert */}
      {pendingLease && (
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
                  Your landlord has sent you a lease agreement for {pendingLease.unit?.label} at {pendingLease.unit?.property?.name}. Please review and sign it to activate your lease.
                </p>
                <Button asChild className="bg-yellow-600 hover:bg-yellow-700">
                  <Link to={`/lease/sign/${pendingLease.id}`}>
                    <FileText className="h-4 w-4 mr-2" />
                    Review & Sign Lease
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {!displayLease ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Active Lease</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-sm">
              {leases.length > 0 ? (
                <>
                  You have {leases.length} lease{leases.length > 1 ? 's' : ''} in the system,
                  but {leases.length > 1 ? 'none are' : 'it is not'} currently active or pending signature.
                  {leases.length > 0 && (
                    <span className="block mt-2 text-xs">
                      Lease status{leases.length > 1 ? 'es' : ''}: {leases.map(l => l.status).join(', ')}
                    </span>
                  )}
                </>
              ) : (
                <>
                  You don't have an active lease yet. Once your application is
                  approved and you sign a lease, it will appear here.
                </>
              )}
            </p>
            <Button asChild>
              <Link to="/application">View Applications</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <LeaseTermsCard lease={displayLease} />
            <DocumentsCard lease={displayLease} />
          </div>
          <div>
            <PropertyCard lease={displayLease} />
          </div>
        </div>
      )}
    </div>
  );
}
