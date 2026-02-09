import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  FileText,
  Calendar,
  DollarSign,
  User,
  Building2,
  MapPin,
  Download,
  Eye,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Filter,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  getLandlordLeases,
  getLandlordLeaseStats,
  downloadLeaseTemplate,
  type Lease,
} from "@/services/leases.service";
import { downloadSignedLease } from "@/services/pdf.service";
import { toast } from "sonner";

type FilterStatus = "all" | "draft" | "pending_tenant_signature" | "pending_landlord_signature" | "active" | "termination_notice" | "completed" | "cancelled";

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
    draft: {
      label: "Draft",
      className: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
      icon: <FileText className="h-3 w-3" />,
    },
    pending_tenant_signature: {
      label: "Pending Tenant",
      className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
      icon: <Clock className="h-3 w-3" />,
    },
    pending_landlord_signature: {
      label: "Pending Your Signature",
      className: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
      icon: <AlertCircle className="h-3 w-3" />,
    },
    active: {
      label: "Active",
      className: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    termination_notice: {
      label: "Ending Soon",
      className: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
      icon: <AlertCircle className="h-3 w-3" />,
    },
    completed: {
      label: "Completed",
      className: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    cancelled: {
      label: "Cancelled",
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
      icon: <AlertCircle className="h-3 w-3" />,
    },
  };

  const config = statusConfig[status] || {
    label: status,
    className: "bg-gray-100 text-gray-700",
    icon: <FileText className="h-3 w-3" />,
  };

  return (
    <Badge className={cn("flex items-center gap-1", config.className)}>
      {config.icon}
      {config.label}
    </Badge>
  );
}

function LeaseCard({ lease }: { lease: Lease }) {
  const daysRemaining = lease.end_date
    ? Math.ceil((new Date(lease.end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="pt-6">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-semibold">{lease.unit?.property?.name}</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                {lease.unit?.label}
              </p>
            </div>
            {getStatusBadge(lease.status)}
          </div>

          <Separator />

          {/* Tenant Info */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">{lease.tenant?.full_name}</p>
              <p className="text-xs text-muted-foreground">{lease.tenant?.email}</p>
            </div>
          </div>

          <Separator />

          {/* Lease Details */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Monthly Rent</p>
              <p className="font-semibold text-primary">
                {formatPrice(lease.monthly_rent)} XAF
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Start Date</p>
              <p className="font-medium">{formatDate(lease.start_date)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">End Date</p>
              <p className="font-medium">
                {lease.end_date ? formatDate(lease.end_date) : "Month-to-Month"}
              </p>
            </div>
            {daysRemaining !== null && (lease.status === "active" || lease.status === "FULLY_SIGNED") && (
              <div>
                <p className="text-muted-foreground">Days Remaining</p>
                <p className={cn(
                  "font-medium",
                  daysRemaining <= 30 ? "text-orange-600" : "text-green-600"
                )}>
                  {daysRemaining} days
                </p>
              </div>
            )}
          </div>

          <Separator />

          {/* Signature Status */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              {lease.tenant_signed_at ? (
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              ) : (
                <Clock className="h-4 w-4 text-gray-400" />
              )}
              <span className={lease.tenant_signed_at ? "text-green-600" : "text-muted-foreground"}>
                Tenant {lease.tenant_signed_at ? "signed" : "not signed"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {lease.landlord_signed_at ? (
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              ) : (
                <Clock className="h-4 w-4 text-gray-400" />
              )}
              <span className={lease.landlord_signed_at ? "text-green-600" : "text-muted-foreground"}>
                You {lease.landlord_signed_at ? "signed" : "not signed"}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            {(lease.status === "pending_landlord_signature" || lease.status === "TENANT_SIGNED") && (
              <Button asChild className="flex-1" size="sm">
                <Link to={`/lease/sign/${lease.id}`}>
                  <FileText className="h-4 w-4 mr-2" />
                  Sign Lease
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" className="flex-1" size="sm">
              <Link to={`/leases/${lease.id}`}>
                <Eye className="h-4 w-4 mr-2" />
                View Details
              </Link>
            </Button>
            {/* Download signed lease if both parties signed */}
            {(lease.tenant_signed_at && lease.landlord_signed_at) && (
              <Button
                variant="outline"
                size="sm"
                className="border-green-600 text-green-600 hover:bg-green-100 dark:hover:bg-green-900"
                onClick={async () => {
                  try {
                    await downloadSignedLease(lease);
                    toast.success("Signed lease downloaded");
                  } catch (error) {
                    toast.error("Failed to download");
                  }
                }}
                title="Download signed lease"
              >
                <Download className="h-4 w-4" />
              </Button>
            )}
            {/* Download original template if available */}
            {lease.lease_document_url && !(lease.tenant_signed_at && lease.landlord_signed_at) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(lease.lease_document_url || "", "_blank")}
                title="Download original template"
              >
                <Download className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function LeasesManagePage() {
  const [leases, setLeases] = useState<Lease[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    pending: 0,
    expiringSoon: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterStatus>("all");

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [leasesData, statsData] = await Promise.all([
        getLandlordLeases(),
        getLandlordLeaseStats(),
      ]);
      setLeases(leasesData);
      setStats(statsData);
    } catch (err) {
      console.error("Error loading leases:", err);
      setError("Failed to load leases");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      await downloadLeaseTemplate();
      toast.success("Lease template downloaded successfully!");
    } catch (error) {
      console.error("Error downloading template:", error);
      toast.error("Failed to download lease template");
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: load once on mount
  useEffect(() => {
    loadData();
  }, []);

  const filteredLeases = leases.filter((lease) => {
    if (filter === "all") return true;
    // Treat "active" and "FULLY_SIGNED" as the same status
    if (filter === "active") {
      return lease.status === "active" || lease.status === "FULLY_SIGNED";
    }
    return lease.status === filter;
  });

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
          <h3 className="text-lg font-medium mb-2">Error Loading Leases</h3>
          <p className="text-muted-foreground text-center mb-4 max-w-sm">
            {error}
          </p>
          <Button onClick={loadData}>Try Again</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Leases</h1>
          <p className="text-muted-foreground">
            Manage all your property lease agreements
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleDownloadTemplate}
          className="hidden sm:flex"
        >
          <Download className="h-4 w-4 mr-2" />
          Download Template
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                <FileText className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-sm text-muted-foreground">Total Leases</p>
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
                <p className="text-2xl font-bold">{stats.active}</p>
                <p className="text-sm text-muted-foreground">Active</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-yellow-100 dark:bg-yellow-900 flex items-center justify-center">
                <Clock className="h-6 w-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.pending}</p>
                <p className="text-sm text-muted-foreground">Pending Signatures</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-orange-100 dark:bg-orange-900 flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.expiringSoon}</p>
                <p className="text-sm text-muted-foreground">Expiring Soon</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-4">
        <Filter className="h-5 w-5 text-muted-foreground" />
        <Select value={filter} onValueChange={(value) => setFilter(value as FilterStatus)}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Leases ({leases.length})</SelectItem>
            <SelectItem value="active">Active ({leases.filter(l => l.status === "active" || l.status === "FULLY_SIGNED").length})</SelectItem>
            <SelectItem value="pending_tenant_signature">Pending Tenant ({leases.filter(l => l.status === "pending_tenant_signature" || l.status === "SENT_TO_TENANT").length})</SelectItem>
            <SelectItem value="pending_landlord_signature">Pending Your Signature ({leases.filter(l => l.status === "pending_landlord_signature" || l.status === "TENANT_SIGNED").length})</SelectItem>
            <SelectItem value="termination_notice">Ending Soon ({leases.filter(l => l.status === "termination_notice").length})</SelectItem>
            <SelectItem value="completed">Completed ({leases.filter(l => l.status === "completed").length})</SelectItem>
            <SelectItem value="cancelled">Cancelled ({leases.filter(l => l.status === "cancelled").length})</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Leases List */}
      {filteredLeases.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Leases Found</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-sm">
              {filter === "all"
                ? "You don't have any leases yet. Approve applications to create leases."
                : `No leases with status: ${filter.replace(/_/g, " ")}`
              }
            </p>
            {filter !== "all" && (
              <Button onClick={() => setFilter("all")} variant="outline">
                View All Leases
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLeases.map((lease) => (
            <LeaseCard key={lease.id} lease={lease} />
          ))}
        </div>
      )}
    </div>
  );
}
