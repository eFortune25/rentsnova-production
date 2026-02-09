import { useState, useEffect } from "react";
import {
  CreditCard,
  DollarSign,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  User,
  Building2,
  Filter,
  Download,
  Receipt,
  Loader2,
  Search,
  XCircle,
  Eye,
  FileText,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  getLandlordPayments,
  getLandlordPaymentStats,
  recordPayment,
  getPaymentProofs,
  type Payment,
  type PaymentStats,
  type PaymentProof,
} from "@/services/payments.service";
import { downloadPaymentReceipt } from "@/services/pdf.service";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { ReviewProofDialog } from "@/components/payments/ReviewProofDialog";
import { RentPaymentLedger } from "@/components/payments/RentPaymentLedger";
import { LandlordRentTrustDashboard } from "@/components/payments/LandlordRentTrustDashboard";

type FilterStatus = "all" | "pending" | "overdue" | "paid" | "partial";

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

function getDaysOverdue(dueDate: string) {
  const due = new Date(dueDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const diff = Math.ceil((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

function getStatusBadge(status: Payment["status"]) {
  const statusConfig: Record<string, { label: string; icon: typeof CheckCircle2; className: string }> = {
    // Old statuses
    paid: {
      label: "Paid",
      icon: CheckCircle2,
      className: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
    },
    pending: {
      label: "Pending",
      icon: Clock,
      className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
    },
    partial: {
      label: "Partial",
      icon: Clock,
      className: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
    },
    overdue: {
      label: "Overdue",
      icon: AlertTriangle,
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
    cancelled: {
      label: "Cancelled",
      icon: XCircle,
      className: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300",
    },
    // Phase 1 new statuses
    UPCOMING: {
      label: "Upcoming",
      icon: Calendar,
      className: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300",
    },
    DUE: {
      label: "Due",
      icon: AlertTriangle,
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
    LATE: {
      label: "Late",
      icon: XCircle,
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
    PENDING: {
      label: "Pending Approval",
      icon: Clock,
      className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
    },
    PAID: {
      label: "Paid",
      icon: CheckCircle2,
      className: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
    },
    REJECTED: {
      label: "Rejected",
      icon: XCircle,
      className: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
    },
    // Phase 1: Proof uploaded status
    proof_uploaded: {
      label: "Proof Uploaded",
      icon: FileText,
      className: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
    },
    approved: {
      label: "Approved",
      icon: CheckCircle2,
      className: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
    },
    rejected: {
      label: "Rejected",
      icon: XCircle,
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
  };

  const config = statusConfig[status] || statusConfig.pending;
  const Icon = config.icon;

  return (
    <Badge variant="outline" className={cn("gap-1", config.className)}>
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}

function StatsCards({ stats }: { stats: PaymentStats }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">This Month</p>
              <p className="text-2xl font-bold">{formatPrice(stats.collectedThisMonth)}</p>
              <p className="text-xs text-muted-foreground">XAF collected</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Collected</p>
              <p className="text-2xl font-bold">{formatPrice(stats.totalCollected)}</p>
              <p className="text-xs text-muted-foreground">{stats.paidCount} payments</p>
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
              <p className="text-sm text-muted-foreground">Pending</p>
              <p className="text-2xl font-bold">{formatPrice(stats.totalPending)}</p>
              <p className="text-xs text-muted-foreground">{stats.pendingCount} payments</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className={stats.overdueCount > 0 ? "border-red-500" : ""}>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-red-100 dark:bg-red-900 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Overdue</p>
              <p className="text-2xl font-bold text-red-600">{formatPrice(stats.totalOverdue)}</p>
              <p className="text-xs text-muted-foreground">{stats.overdueCount} payments</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface RecordPaymentDialogProps {
  payment: Payment | null;
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    paidAmount: number;
    paymentMethod: string;
    referenceNumber: string;
    notes: string;
  }) => Promise<void>;
}

function RecordPaymentDialog({ payment, open, onClose, onSubmit }: RecordPaymentDialogProps) {
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("mobile_money");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (payment) {
      setPaidAmount((payment.amount - payment.paid_amount).toString());
      setPaymentMethod("mobile_money");
      setReferenceNumber("");
      setNotes("");
    }
  }, [payment]);

  const handleSubmit = async () => {
    if (!paidAmount || Number(paidAmount) <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        paidAmount: Number(paidAmount),
        paymentMethod,
        referenceNumber,
        notes,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!payment) return null;

  const remainingAmount = payment.amount - payment.paid_amount;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Record payment received from {payment.tenant?.full_name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Payment Info */}
          <div className="p-3 bg-muted rounded-lg space-y-1">
            <p className="text-sm font-medium">{payment.period_label || "Payment"}</p>
            <p className="text-xs text-muted-foreground">
              {payment.unit?.label} - {payment.unit?.property?.name}
            </p>
            <div className="flex justify-between text-sm mt-2">
              <span>Total Amount:</span>
              <span className="font-medium">{formatPrice(payment.amount)} XAF</span>
            </div>
            {payment.paid_amount > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Already Paid:</span>
                <span className="font-medium">{formatPrice(payment.paid_amount)} XAF</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold">
              <span>Remaining:</span>
              <span>{formatPrice(remainingAmount)} XAF</span>
            </div>
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">Amount Received *</Label>
            <Input
              id="amount"
              type="number"
              placeholder="Enter amount"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              max={remainingAmount}
            />
            <p className="text-xs text-muted-foreground">
              Max: {formatPrice(remainingAmount)} XAF
            </p>
          </div>

          {/* Payment Method */}
          <div className="space-y-2">
            <Label htmlFor="method">Payment Method *</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mobile_money">Mobile Money</SelectItem>
                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Reference Number */}
          <div className="space-y-2">
            <Label htmlFor="reference">Reference / Transaction ID</Label>
            <Input
              id="reference"
              placeholder="e.g., TXN123456"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
            />
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              placeholder="Any additional notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Recording...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Record Payment
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentCard({
  payment,
  onRecordPayment,
  onDownloadReceipt,
  isDownloading,
  onReviewProof,
  isLoadingProof,
}: {
  payment: Payment;
  onRecordPayment: (payment: Payment) => void;
  onDownloadReceipt: (payment: Payment) => void;
  isDownloading: boolean;
  onReviewProof?: (payment: Payment) => void;
  isLoadingProof?: boolean;
}) {
  const daysOverdue = payment.status === "overdue" ? getDaysOverdue(payment.due_date) : 0;

  return (
    <Card className={cn(payment.status === "overdue" && "border-red-300")}>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-4">
          {/* Left: Tenant & Property Info */}
          <div className="flex items-start gap-4">
            <div className={cn(
              "h-12 w-12 rounded-full flex items-center justify-center",
              payment.status === "paid" ? "bg-green-100 dark:bg-green-900" :
              payment.status === "overdue" ? "bg-red-100 dark:bg-red-900" :
              "bg-blue-100 dark:bg-blue-900"
            )}>
              <User className={cn(
                "h-6 w-6",
                payment.status === "paid" ? "text-green-600" :
                payment.status === "overdue" ? "text-red-600" :
                "text-blue-600"
              )} />
            </div>
            <div>
              <p className="font-medium">{payment.tenant?.full_name || "Tenant"}</p>
              <p className="text-sm text-muted-foreground flex items-center gap-1">
                <Building2 className="h-3 w-3" />
                {payment.unit?.label} - {payment.unit?.property?.name}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {payment.period_label || payment.payment_type}
              </p>
            </div>
          </div>

          {/* Right: Amount & Status */}
          <div className="text-right">
            <p className="text-xl font-bold">{formatPrice(payment.amount)} XAF</p>
            {payment.paid_amount > 0 && payment.status !== "paid" && (
              <p className="text-sm text-green-600">
                Paid: {formatPrice(payment.paid_amount)} XAF
              </p>
            )}
            <div className="mt-1">{getStatusBadge(payment.status)}</div>
          </div>
        </div>

        <Separator className="my-4" />

        {/* Bottom: Due Date & Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              Due: {formatDate(payment.due_date)}
            </span>
            {payment.status === "overdue" && daysOverdue > 0 && (
              <span className="text-red-600 font-medium">
                {daysOverdue} days overdue
              </span>
            )}
            {payment.status === "paid" && payment.paid_at && (
              <span className="text-green-600">
                Paid: {formatDate(payment.paid_at)}
              </span>
            )}
          </div>

          <div className="flex gap-2">
            {/* Phase 1: Review Proof Button - Show for payments with uploaded proof */}
            {(payment.status === "PENDING" || payment.status === "proof_uploaded" ||
              (payment.proof_count && payment.proof_count > 0 && payment.status === "pending")) &&
              onReviewProof && (
              <Button
                size="sm"
                onClick={() => onReviewProof(payment)}
                disabled={isLoadingProof}
                className="gap-1 bg-yellow-600 hover:bg-yellow-700"
              >
                {isLoadingProof ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
                Review Proof {payment.proof_count ? `(${payment.proof_count})` : ''}
              </Button>
            )}

            {/* Existing Record Payment Button */}
            {(payment.status === "pending" || payment.status === "overdue" || payment.status === "partial" ||
              payment.status === "DUE" || payment.status === "LATE") && (
              <Button
                size="sm"
                onClick={() => onRecordPayment(payment)}
                className="gap-1"
              >
                <CheckCircle2 className="h-4 w-4" />
                Record Payment
              </Button>
            )}

            {/* Download Receipt Button */}
            {(payment.status === "paid" || payment.status === "PAID") && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onDownloadReceipt(payment)}
                disabled={isDownloading}
                className="gap-1"
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Receipt className="h-4 w-4" />
                )}
                Receipt
              </Button>
            )}
          </div>
        </div>

        {/* Payment Details (if paid) */}
        {payment.status === "paid" && (payment.payment_method || payment.reference_number) && (
          <div className="mt-3 pt-3 border-t text-sm text-muted-foreground">
            {payment.payment_method && (
              <span className="mr-4">
                Method: {payment.payment_method === "mobile_money" ? "Mobile Money" :
                        payment.payment_method === "bank_transfer" ? "Bank Transfer" :
                        payment.payment_method}
              </span>
            )}
            {payment.reference_number && (
              <span>Ref: {payment.reference_number}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PaymentsManagePage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [showRecordDialog, setShowRecordDialog] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Phase 1: Review proof dialog
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [selectedProof, setSelectedProof] = useState<(PaymentProof & { payment?: Payment }) | null>(null);
  const [loadingProofs, setLoadingProofs] = useState<string | null>(null);

  // Lease filter for calendar
  const [selectedLeaseId, setSelectedLeaseId] = useState<string>("all");
  const [allActiveLeases, setAllActiveLeases] = useState<Array<{
    id: string;
    tenant_name: string;
    unit_label: string;
    property_name: string;
  }>>([]);

  const loadData = async () => {
    try {
      setIsLoading(true);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();

      const [paymentsData, statsData] = await Promise.all([
        getLandlordPayments(filter !== "all" ? { status: filter } : undefined),
        getLandlordPaymentStats(),
      ]);
      setPayments(paymentsData);
      setStats(statsData);

      // Fetch all active leases separately
      if (user) {
        const { data: leasesData } = await supabase
          .from("leases")
          .select(`
            id,
            tenant:profiles!leases_tenant_id_fkey(full_name),
            unit:units!leases_unit_id_fkey(
              label,
              property:properties(name, landlord_id)
            )
          `)
          .eq("status", "active");

        if (leasesData) {
          // Filter and process leases
          const landlordLeases = leasesData
            .filter((lease) => {
              const unit = Array.isArray(lease.unit) ? lease.unit[0] : lease.unit;
              const property = unit?.property ? (Array.isArray(unit.property) ? unit.property[0] : unit.property) : null;
              return property?.landlord_id === user.id;
            })
            .map((lease) => {
              const tenant = Array.isArray(lease.tenant) ? lease.tenant[0] : lease.tenant;
              const unit = Array.isArray(lease.unit) ? lease.unit[0] : lease.unit;
              const property = unit?.property ? (Array.isArray(unit.property) ? unit.property[0] : unit.property) : null;

              return {
                id: lease.id,
                tenant_name: tenant?.full_name || "Unknown Tenant",
                unit_label: unit?.label || "Unknown Unit",
                property_name: property?.name || "Unknown Property",
              };
            });

          setAllActiveLeases(landlordLeases);
          console.log("📋 Loaded all active leases:", landlordLeases);
        }
      }
    } catch (error) {
      console.error("Error loading payments:", error);
      toast.error("Failed to load payments");
    } finally {
      setIsLoading(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload when filter changes
  useEffect(() => {
    loadData();

    // Subscribe to real-time updates
    const channel = supabase
      .channel("landlord-payments")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payments",
        },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [filter]);

  const handleRecordPayment = async (data: {
    paidAmount: number;
    paymentMethod: string;
    referenceNumber: string;
    notes: string;
  }) => {
    if (!selectedPayment) return;

    try {
      await recordPayment({
        paymentId: selectedPayment.id,
        paidAmount: data.paidAmount,
        paymentMethod: data.paymentMethod,
        referenceNumber: data.referenceNumber || undefined,
        notes: data.notes || undefined,
      });
      toast.success("Payment recorded successfully!");
      await loadData();
    } catch (error) {
      console.error("Error recording payment:", error);
      toast.error("Failed to record payment");
      throw error;
    }
  };

  const handleDownloadReceipt = async (payment: Payment) => {
    try {
      setDownloadingId(payment.id);
      await downloadPaymentReceipt(payment);
      toast.success("Receipt downloaded!");
    } catch (error) {
      console.error("Error downloading receipt:", error);
      toast.error("Failed to download receipt");
    } finally {
      setDownloadingId(null);
    }
  };

  // Phase 1: Handle reviewing payment proof
  const handleReviewProof = async (payment: Payment) => {
    try {
      setLoadingProofs(payment.id);
      const proofs = await getPaymentProofs(payment.id);

      if (proofs.length === 0) {
        toast.error("No proof uploaded for this payment");
        return;
      }

      // Get the latest proof
      const latestProof = proofs[0];

      // Attach payment data to proof for display
      setSelectedProof({ ...latestProof, payment });
      setShowReviewDialog(true);
    } catch (error) {
      console.error("Error loading proof:", error);
      toast.error("Failed to load payment proof");
    } finally {
      setLoadingProofs(null);
    }
  };

  // Filter payments by search term
  const filteredPayments = payments.filter((payment) => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      payment.tenant?.full_name?.toLowerCase().includes(search) ||
      payment.unit?.label?.toLowerCase().includes(search) ||
      payment.unit?.property?.name?.toLowerCase().includes(search) ||
      payment.period_label?.toLowerCase().includes(search)
    );
  });

  // Get unique leases for filtering
  const uniqueLeases = Array.from(
    new Map(
      payments
        .filter(p => p.lease_id) // Only require lease_id to be present
        .map(p => [
          p.lease_id,
          {
            id: p.lease_id,
            tenant_name: p.tenant?.full_name || "Unknown Tenant",
            unit_label: p.unit?.label || "Unknown Unit",
            property_name: p.unit?.property?.name || "Unknown Property",
          }
        ])
    ).values()
  );

  // Auto-select first lease if there's only one, or if no lease selected yet
  const firstLeaseId = uniqueLeases.length === 1 ? uniqueLeases[0].id : null;
  useEffect(() => {
    if (firstLeaseId && selectedLeaseId === "all") {
      setSelectedLeaseId(firstLeaseId);
    }
  }, [firstLeaseId, selectedLeaseId]);

  // Filter payments by selected lease (for calendar)
  const calendarPayments = selectedLeaseId === "all"
    ? filteredPayments
    : filteredPayments.filter(p => p.lease_id === selectedLeaseId);

  // Separate payments by priority: Needs Review > Overdue > Others
  const needsReviewPayments = filteredPayments.filter(p =>
    p.status === "proof_uploaded" || p.status === "PENDING" ||
    (p.status === "pending" && p.proof_count && p.proof_count > 0)
  );
  const overduePayments = filteredPayments.filter(p =>
    p.status === "overdue" && !needsReviewPayments.includes(p)
  );
  const otherPayments = filteredPayments.filter(p =>
    !needsReviewPayments.includes(p) && !overduePayments.includes(p)
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Payments</h1>
        <p className="text-muted-foreground">
          Track and manage rent payments from tenants
        </p>
      </div>

      {/* Stats Cards */}
      {stats && <StatsCards stats={stats} />}

      {/* RentsNova Dashboard */}
      <LandlordRentTrustDashboard />

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by tenant, property, or unit..."
                  className="pl-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Select value={filter} onValueChange={(v) => setFilter(v as FilterStatus)}>
                <SelectTrigger className="w-40">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Payments</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="partial">Partial</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lease Selector - Show when multiple leases exist */}
      {uniqueLeases.length > 1 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="h-5 w-5" />
              Select a Tenant/Lease
            </CardTitle>
            <CardDescription>
              Choose which tenant's payment records to view
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* All Leases Option */}
              <button
                type="button"
                onClick={() => setSelectedLeaseId("all")}
                className={cn(
                  "p-4 rounded-lg border-2 text-left transition-all hover:shadow-md",
                  selectedLeaseId === "all"
                    ? "border-primary bg-primary/5"
                    : "border-muted hover:border-primary/50"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                    <Building2 className="h-5 w-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="font-medium">All Tenants</p>
                    <p className="text-xs text-muted-foreground">
                      {uniqueLeases.length} active leases
                    </p>
                  </div>
                </div>
              </button>

              {/* Individual Lease Cards */}
              {uniqueLeases.map((lease) => {
                const leasePayments = payments.filter(p => p.lease_id === lease.id);
                const hasOverdue = leasePayments.some(p => p.status === "overdue" || p.status === "LATE" || p.status === "DUE");
                const hasPendingReview = leasePayments.some(p => p.status === "proof_uploaded" || p.status === "PENDING");

                return (
                  <button
                    key={lease.id}
                    type="button"
                    onClick={() => setSelectedLeaseId(lease.id)}
                    className={cn(
                      "p-4 rounded-lg border-2 text-left transition-all hover:shadow-md",
                      selectedLeaseId === lease.id
                        ? "border-primary bg-primary/5"
                        : "border-muted hover:border-primary/50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "h-10 w-10 rounded-full flex items-center justify-center",
                        hasOverdue ? "bg-red-100 dark:bg-red-900" :
                        hasPendingReview ? "bg-yellow-100 dark:bg-yellow-900" :
                        "bg-green-100 dark:bg-green-900"
                      )}>
                        <User className={cn(
                          "h-5 w-5",
                          hasOverdue ? "text-red-600" :
                          hasPendingReview ? "text-yellow-600" :
                          "text-green-600"
                        )} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{lease.tenant_name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {lease.unit_label} • {lease.property_name}
                        </p>
                      </div>
                      {(hasOverdue || hasPendingReview) && (
                        <div className="flex-shrink-0">
                          {hasOverdue && (
                            <Badge variant="destructive" className="text-xs">Overdue</Badge>
                          )}
                          {hasPendingReview && !hasOverdue && (
                            <Badge variant="outline" className="text-xs bg-yellow-100 text-yellow-700">Review</Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lease Selector for Ledger - Always visible with prominent styling */}
      <Card className="border-2 border-orange-300 bg-orange-50/50 dark:bg-orange-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Building2 className="h-5 w-5 text-orange-600" />
            Payment Ledger Selector
          </CardTitle>
          <CardDescription>
            {isLoading
              ? "Loading your leases..."
              : allActiveLeases.length > 0
                ? `Select a lease to view detailed payment history (${allActiveLeases.length} active lease${allActiveLeases.length !== 1 ? 's' : ''} found)`
                : uniqueLeases.length > 0
                  ? `Select from ${uniqueLeases.length} leases with payment records`
                  : "No leases found - create a lease first to track payments"
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Label htmlFor="ledger-lease-selector" className="text-sm font-medium">
              Select Lease / Unit
            </Label>

            {isLoading ? (
              <div className="flex items-center gap-2 py-3 px-4 bg-white dark:bg-gray-800 rounded-lg border text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading your leases...
              </div>
            ) : (allActiveLeases.length > 0 || uniqueLeases.length > 0) ? (
              <Select
                value={selectedLeaseId === "all" ? "" : selectedLeaseId}
                onValueChange={setSelectedLeaseId}
              >
                <SelectTrigger id="ledger-lease-selector" className="w-full bg-white dark:bg-gray-800 h-12">
                  <SelectValue placeholder="Click here to choose a lease..." />
                </SelectTrigger>
                <SelectContent>
                  {/* Show allActiveLeases first if available, otherwise fall back to uniqueLeases */}
                  {(allActiveLeases.length > 0 ? allActiveLeases : uniqueLeases).map((lease) => (
                    <SelectItem key={lease.id} value={lease.id}>
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{lease.tenant_name}</span>
                        <span className="text-muted-foreground">•</span>
                        <span className="text-sm text-muted-foreground">
                          {lease.property_name} - {lease.unit_label}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="py-3 px-4 bg-white dark:bg-gray-800 rounded-lg border text-sm text-muted-foreground">
                No active leases found. Create a lease to start tracking payments.
              </div>
            )}


          </div>
        </CardContent>
      </Card>

      {/* Rent Payment Ledger */}
      {selectedLeaseId !== "all" && selectedLeaseId !== "" && (
        <RentPaymentLedger leaseId={selectedLeaseId} showLeaseSelector={false} />
      )}

      {payments.length > 0 && selectedLeaseId === "all" && uniqueLeases.length > 1 && (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Rent Payment Ledger
            </CardTitle>
            <CardDescription>
              Select a specific tenant above to view their detailed payment ledger
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-6">
              <FileText className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground text-sm">
                Use the tenant selector above to choose which lease's payment ledger to view
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Show ledger directly if only one lease */}
      {payments.length > 0 && selectedLeaseId === "all" && uniqueLeases.length === 1 && (
        <RentPaymentLedger leaseId={uniqueLeases[0].id} />
      )}

      {/* Overdue Alert */}
      {overduePayments.length > 0 && filter === "all" && (
        <Card className="border-red-500 bg-red-50 dark:bg-red-950">
          <CardHeader className="pb-3">
            <CardTitle className="text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              {overduePayments.length} Overdue Payment{overduePayments.length > 1 ? "s" : ""}
            </CardTitle>
            <CardDescription className="text-red-600 dark:text-red-400">
              Total overdue: {formatPrice(stats?.totalOverdue || 0)} XAF
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Payments List */}
      {filteredPayments.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CreditCard className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Payments Found</h3>
            <p className="text-muted-foreground text-center max-w-sm">
              {searchTerm
                ? "No payments match your search criteria."
                : filter !== "all"
                ? `No ${filter} payments found.`
                : "Payments will appear here once you have active leases."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Phase 1: Show "Needs Review" first */}
          {needsReviewPayments.length > 0 && filter === "all" && (
            <div className="space-y-3">
              <h3 className="font-semibold text-blue-600 flex items-center gap-2">
                <Eye className="h-4 w-4" />
                Needs Review ({needsReviewPayments.length})
              </h3>
              <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-700 dark:text-blue-300 mb-3">
                  These payments have proof uploaded and are waiting for your review.
                </p>
              </div>
              {needsReviewPayments.map((payment) => (
                <PaymentCard
                  key={payment.id}
                  payment={payment}
                  onRecordPayment={(p) => {
                    setSelectedPayment(p);
                    setShowRecordDialog(true);
                  }}
                  onDownloadReceipt={handleDownloadReceipt}
                  isDownloading={downloadingId === payment.id}
                  onReviewProof={handleReviewProof}
                  isLoadingProof={loadingProofs === payment.id}
                />
              ))}
            </div>
          )}

          {/* Show overdue second */}
          {overduePayments.length > 0 && filter === "all" && (
            <div className="space-y-3">
              <h3 className="font-semibold text-red-600 flex items-center gap-2 mt-6">
                <AlertTriangle className="h-4 w-4" />
                Overdue ({overduePayments.length})
              </h3>
              {overduePayments.map((payment) => (
                <PaymentCard
                  key={payment.id}
                  payment={payment}
                  onRecordPayment={(p) => {
                    setSelectedPayment(p);
                    setShowRecordDialog(true);
                  }}
                  onDownloadReceipt={handleDownloadReceipt}
                  isDownloading={downloadingId === payment.id}
                  onReviewProof={handleReviewProof}
                  isLoadingProof={loadingProofs === payment.id}
                />
              ))}
            </div>
          )}

          {/* Other payments */}
          {(filter === "all" ? otherPayments : filteredPayments).length > 0 && (
            <div className="space-y-3">
              {filter === "all" && (needsReviewPayments.length > 0 || overduePayments.length > 0) && (
                <h3 className="font-semibold text-muted-foreground flex items-center gap-2 mt-6">
                  <Clock className="h-4 w-4" />
                  Other Payments ({otherPayments.length})
                </h3>
              )}
              {(filter === "all" ? otherPayments : filteredPayments).map((payment) => (
                <PaymentCard
                  key={payment.id}
                  payment={payment}
                  onRecordPayment={(p) => {
                    setSelectedPayment(p);
                    setShowRecordDialog(true);
                  }}
                  onDownloadReceipt={handleDownloadReceipt}
                  isDownloading={downloadingId === payment.id}
                  onReviewProof={handleReviewProof}
                  isLoadingProof={loadingProofs === payment.id}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Record Payment Dialog */}
      <RecordPaymentDialog
        payment={selectedPayment}
        open={showRecordDialog}
        onClose={() => {
          setShowRecordDialog(false);
          setSelectedPayment(null);
        }}
        onSubmit={handleRecordPayment}
      />

      {/* Phase 1: Review Proof Dialog */}
      <ReviewProofDialog
        proof={selectedProof}
        open={showReviewDialog}
        onOpenChange={setShowReviewDialog}
        onSuccess={() => {
          loadData();
          setSelectedProof(null);
        }}
      />
    </div>
  );
}
