import { useState, useEffect } from "react";
import {
  CreditCard,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  Receipt,
  AlertCircle,
  Loader2,
  FileText,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import {
  getTenantPayments,
  getTenantPaymentSummary,
  type Payment,
  type TenantPaymentSummary,
} from "@/services/payments.service";
import { downloadPaymentReceipt } from "@/services/pdf.service";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { UploadProofDialog } from "@/components/payments/UploadProofDialog";
import { RentPaymentLedger } from "@/components/payments/RentPaymentLedger";
import { RentTrustScoreCard } from "@/components/payments/RentTrustScore";

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatPrice(price: number) {
  return new Intl.NumberFormat("fr-FR").format(price);
}

function getDaysUntilDue(dueDate: string) {
  const due = new Date(dueDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const diff = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

function getStatusBadge(status: Payment["status"]) {
  // Normalize status to lowercase for consistent matching
  const normalizedStatus = status?.toLowerCase() || "pending";

  const statusConfig: Record<string, { label: string; icon: typeof CheckCircle2; className: string }> = {
    // Paid/Approved statuses
    paid: {
      label: "Paid",
      icon: CheckCircle2,
      className: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
    },
    approved: {
      label: "Paid",
      icon: CheckCircle2,
      className: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
    },
    // Pending/Under Review statuses
    pending: {
      label: "Pending",
      icon: Clock,
      className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
    },
    proof_uploaded: {
      label: "Under Review",
      icon: Clock,
      className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
    },
    // Other statuses
    partial: {
      label: "Partial",
      icon: Clock,
      className: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
    },
    overdue: {
      label: "Overdue",
      icon: XCircle,
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
    late: {
      label: "Late",
      icon: XCircle,
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
    cancelled: {
      label: "Cancelled",
      icon: XCircle,
      className: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300",
    },
    upcoming: {
      label: "Upcoming",
      icon: Calendar,
      className: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300",
    },
    due: {
      label: "Due",
      icon: AlertCircle,
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
    rejected: {
      label: "Rejected",
      icon: XCircle,
      className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    },
  };

  const config = statusConfig[normalizedStatus] || statusConfig.upcoming;
  const Icon = config.icon;

  return (
    <Badge variant="outline" className={cn("gap-1", config.className)}>
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}

function NextPaymentCard({
  summary,
  nextPayment
}: {
  summary: TenantPaymentSummary;
  nextPayment: Payment | null;
}) {
  if (!summary.nextDueDate) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Next Payment</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-8">
          <CheckCircle2 className="h-12 w-12 text-green-500 mb-4" />
          <p className="text-lg font-medium text-green-600">All Caught Up!</p>
          <p className="text-muted-foreground text-sm">No pending payments</p>
        </CardContent>
      </Card>
    );
  }

  const daysUntil = getDaysUntilDue(summary.nextDueDate);
  const isOverdue = daysUntil < 0;
  const isDueSoon = daysUntil <= 5 && daysUntil >= 0;

  return (
    <Card
      className={cn(
        isOverdue && "border-red-500",
        isDueSoon && "border-yellow-500"
      )}
    >
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Next Payment</CardTitle>
          {isOverdue ? (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              Overdue
            </Badge>
          ) : isDueSoon ? (
            <Badge className="bg-yellow-500 gap-1">
              <Clock className="h-3 w-3" />
              Due Soon
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1">
              <Calendar className="h-3 w-3" />
              On Track
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-center py-4">
          <p className="text-4xl font-bold text-primary">
            {formatPrice(summary.nextDueAmount)} XAF
          </p>
          <p className="text-muted-foreground mt-1">
            {nextPayment?.period_label || "Rent"} - Due on {formatDate(summary.nextDueDate)}
          </p>
          {!isOverdue && daysUntil >= 0 && (
            <p className="text-sm text-muted-foreground">
              {daysUntil === 0 ? "Due today" : `${daysUntil} days remaining`}
            </p>
          )}
          {isOverdue && (
            <p className="text-sm text-red-600 font-medium">
              {Math.abs(daysUntil)} days overdue
            </p>
          )}
        </div>

        {nextPayment?.unit && (
          <div className="text-center text-sm text-muted-foreground">
            <p>{nextPayment.unit.label} - {nextPayment.unit.property?.name}</p>
          </div>
        )}

        <div className="bg-muted/50 p-4 rounded-lg">
          <p className="text-sm text-muted-foreground mb-2">Payment Instructions:</p>
          <p className="text-sm">
            Contact your landlord for payment details. Upload your receipt after paying for confirmation.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PaymentStatsCard({ summary }: { summary: TenantPaymentSummary }) {
  const totalPayments = summary.onTimePayments + summary.latePayments;
  const onTimePercentage =
    totalPayments > 0 ? (summary.onTimePayments / totalPayments) * 100 : 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Payment Stats</CardTitle>
        <CardDescription>Your payment history overview</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {totalPayments > 0 ? (
          <>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">On-time payments</span>
                <span className="font-medium">{Math.round(onTimePercentage)}%</span>
              </div>
              <Progress value={onTimePercentage} className="h-2" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-3 bg-green-50 dark:bg-green-950 rounded-lg">
                <p className="text-2xl font-bold text-green-600">
                  {summary.onTimePayments}
                </p>
                <p className="text-xs text-green-700 dark:text-green-400">On Time</p>
              </div>
              <div className="text-center p-3 bg-red-50 dark:bg-red-950 rounded-lg">
                <p className="text-2xl font-bold text-red-600">
                  {summary.latePayments}
                </p>
                <p className="text-xs text-red-700 dark:text-red-400">Late</p>
              </div>
            </div>
          </>
        ) : (
          <div className="text-center py-4 text-muted-foreground">
            <p>No payment history yet</p>
          </div>
        )}

        <Separator />

        <div className="space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total Paid</span>
            <span className="font-semibold text-green-600">
              {formatPrice(summary.totalPaid)} XAF
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Current Balance</span>
            <span className={cn(
              "font-semibold",
              summary.currentBalance > 0 ? "text-red-600" : "text-green-600"
            )}>
              {formatPrice(summary.currentBalance)} XAF
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PaymentHistoryCard({
  payments,
  onDownloadReceipt,
  downloadingId,
  onUploadProof,
}: {
  payments: Payment[];
  onDownloadReceipt: (payment: Payment) => void;
  downloadingId: string | null;
  onUploadProof: (payment: Payment) => void;
}) {
  // Separate payments by category (Phase 1 updated)
  // Include ALL statuses that should show in Upcoming/Pending section
  const upcomingPayments = payments.filter(p => {
    const status = p.status?.toLowerCase() || "";
    // Pending payments (not yet paid)
    if (status === "upcoming" || status === "due" || status === "pending") return true;
    // Payments with uploaded proof awaiting review
    if (status === "proof_uploaded") return true;
    // Rejected payments that need re-upload
    if (status === "rejected") return true;
    // Partial payments
    if (status === "partial") return true;
    // Legacy pending status with future due date
    if (p.status === "pending" && getDaysUntilDue(p.due_date) > 0) return true;
    return false;
  });

  const overduePayments = payments.filter(p => {
    const status = p.status?.toLowerCase() || "";
    return status === "overdue" || status === "late";
  });

  const paidPayments = payments.filter(p => {
    const status = p.status?.toLowerCase() || "";
    return status === "paid" || status === "approved";
  });

  // Get review status for display (case-insensitive)
  const getReviewStatus = (payment: Payment) => {
    const status = payment.status?.toLowerCase() || "";

    // Check if proof was submitted and under review
    if (status === "pending" || status === "proof_uploaded") {
      return { label: "Under Review", color: "bg-yellow-100 text-yellow-700 border-yellow-300 dark:bg-yellow-900 dark:text-yellow-300 dark:border-yellow-700", icon: Clock };
    }
    // Approved/Paid
    if (status === "paid" || status === "approved") {
      return { label: "Approved", color: "bg-green-100 text-green-700 border-green-300 dark:bg-green-900 dark:text-green-300 dark:border-green-700", icon: CheckCircle2 };
    }
    // Rejected
    if (status === "rejected") {
      return { label: "Rejected", color: "bg-red-100 text-red-700 border-red-300 dark:bg-red-900 dark:text-red-300 dark:border-red-700", icon: XCircle };
    }
    // No proof submitted yet
    return { label: "Not Submitted", color: "bg-gray-100 text-gray-500 border-gray-300 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-600", icon: FileText };
  };

  const renderPaymentItem = (payment: Payment) => {
    const daysUntil = getDaysUntilDue(payment.due_date);
    const reviewStatus = getReviewStatus(payment);
    const ReviewIcon = reviewStatus.icon;
    const status = payment.status?.toLowerCase() || "";

    // Determine icon background color based on status
    const getIconBgColor = () => {
      if (status === "paid" || status === "approved") return "bg-green-100 dark:bg-green-900";
      if (status === "overdue" || status === "late") return "bg-red-100 dark:bg-red-900";
      if (status === "partial") return "bg-orange-100 dark:bg-orange-900";
      if (status === "pending" || status === "proof_uploaded") return "bg-yellow-100 dark:bg-yellow-900";
      if (status === "rejected") return "bg-red-100 dark:bg-red-900";
      return "bg-blue-100 dark:bg-blue-900";
    };

    // Determine icon based on status
    const getStatusIcon = () => {
      if (status === "paid" || status === "approved") return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      if (status === "overdue" || status === "late") return <XCircle className="h-5 w-5 text-red-600" />;
      if (status === "partial") return <Clock className="h-5 w-5 text-orange-600" />;
      if (status === "pending" || status === "proof_uploaded") return <Clock className="h-5 w-5 text-yellow-600" />;
      if (status === "rejected") return <XCircle className="h-5 w-5 text-red-600" />;
      return <Calendar className="h-5 w-5 text-blue-600" />;
    };

    return (
      <div
        key={payment.id}
        className="relative flex items-center justify-between p-4 bg-muted/50 rounded-lg"
      >
        <div className="flex items-center gap-4">
          <div
            className={cn(
              "h-10 w-10 rounded-full flex items-center justify-center flex-shrink-0",
              getIconBgColor()
            )}
          >
            {getStatusIcon()}
          </div>
          <div>
            <p className="font-medium">
              {payment.period_label || payment.payment_type.charAt(0).toUpperCase() + payment.payment_type.slice(1)}
            </p>
            <p className="text-sm text-muted-foreground">
              {payment.paid_at
                ? `Paid on ${formatDate(payment.paid_at)}`
                : status === "overdue" || status === "late"
                ? `Was due ${formatDate(payment.due_date)}`
                : `Due ${formatDate(payment.due_date)}`}
              {(status === "pending" || status === "upcoming") && daysUntil >= 0 && (
                <span className="text-muted-foreground"> ({daysUntil} days)</span>
              )}
            </p>
            {payment.unit && (
              <p className="text-xs text-muted-foreground">
                {payment.unit.label}
              </p>
            )}
          </div>
        </div>

        {/* Review Status Column - Clear status indicator */}
        <div className="hidden sm:flex flex-col items-center min-w-[100px]">
          <span className="text-xs text-muted-foreground mb-1">Receipt Status</span>
          <Badge variant="outline" className={cn("gap-1", reviewStatus.color)}>
            <ReviewIcon className="h-3 w-3" />
            {reviewStatus.label}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-right">
            <p className="font-semibold">{formatPrice(payment.amount)} XAF</p>
            {status === "partial" && (
              <p className="text-xs text-orange-600">
                Paid: {formatPrice(payment.paid_amount)} XAF
              </p>
            )}
            {getStatusBadge(payment.status)}
          </div>

          {/* Upload Proof Button - for payments that need receipt upload */}
          {(
            status === "upcoming" ||
            status === "due" ||
            status === "late" ||
            status === "rejected" ||
            status === "overdue" ||
            status === "partial"
          ) && (
            <Button
              variant="default"
              size="sm"
              className="bg-primary"
              onClick={() => onUploadProof(payment)}
            >
              <Upload className="h-4 w-4 mr-2" />
              Upload Proof
            </Button>
          )}

          {/* Under Review - receipt submitted, awaiting landlord review */}
          {(status === "pending" || status === "proof_uploaded") && (
            <Button
              variant="outline"
              size="sm"
              className="border-yellow-500 text-yellow-700 hover:bg-yellow-50"
              onClick={() => onUploadProof(payment)}
            >
              <Clock className="h-4 w-4 mr-2" />
              Under Review
            </Button>
          )}

          {/* Download Receipt Button - for approved payments */}
          {(status === "paid" || status === "approved") && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => onDownloadReceipt(payment)}
              disabled={downloadingId === payment.id}
            >
              {downloadingId === payment.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Receipt className="h-4 w-4" />
              )}
            </Button>
          )}
        </div>

        {/* Mobile Review Status - shown on small screens */}
        <div className="sm:hidden absolute top-2 right-2">
          <Badge variant="outline" className={cn("text-xs gap-1", reviewStatus.color)}>
            <ReviewIcon className="h-2.5 w-2.5" />
            {reviewStatus.label}
          </Badge>
        </div>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Payment Schedule & History</CardTitle>
            <CardDescription>Your upcoming and past payments</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Overdue Payments */}
        {overduePayments.length > 0 && (
          <div className="space-y-3">
            <h3 className="font-semibold text-red-600 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Overdue ({overduePayments.length})
            </h3>
            <div className="space-y-2">
              {overduePayments.map(renderPaymentItem)}
            </div>
          </div>
        )}

        {/* Upcoming Payments */}
        {upcomingPayments.length > 0 && (
          <div className="space-y-3">
            <h3 className="font-semibold text-blue-600 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Upcoming ({upcomingPayments.length})
            </h3>
            <div className="space-y-2">
              {upcomingPayments.map(renderPaymentItem)}
            </div>
          </div>
        )}

        {/* Paid Payments */}
        {paidPayments.length > 0 && (
          <div className="space-y-3">
            <h3 className="font-semibold text-green-600 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Paid ({paidPayments.length})
            </h3>
            <div className="space-y-2">
              {paidPayments.slice(0, 6).map(renderPaymentItem)}
            </div>
            {paidPayments.length > 6 && (
              <p className="text-sm text-muted-foreground text-center">
                And {paidPayments.length - 6} more payments...
              </p>
            )}
          </div>
        )}

        {payments.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No payments found</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [summary, setSummary] = useState<TenantPaymentSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [paymentsData, summaryData] = await Promise.all([
        getTenantPayments(),
        getTenantPaymentSummary(),
      ]);

      setPayments(paymentsData);
      setSummary(summaryData);
    } catch (err) {
      console.error("Error loading payments:", err);
      setError("Failed to load payment data");
    } finally {
      setIsLoading(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: load once on mount
  useEffect(() => {
    loadData();

    // Subscribe to real-time updates
    const channel = supabase
      .channel("tenant-payments")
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
  }, []);

  const handleDownloadReceipt = async (payment: Payment) => {
    try {
      setDownloadingId(payment.id);
      await downloadPaymentReceipt(payment);
      toast.success("Receipt downloaded!");
    } catch (err) {
      console.error("Error downloading receipt:", err);
      toast.error("Failed to download receipt");
    } finally {
      setDownloadingId(null);
    }
  };

  // Find the next due payment for display
  const nextPayment = payments.find(p =>
    (p.status === "pending" || p.status === "overdue") &&
    p.due_date === summary?.nextDueDate
  ) || null;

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
          <AlertCircle className="h-12 w-12 text-red-500 mb-4" />
          <h3 className="text-lg font-medium mb-2">Error Loading Payments</h3>
          <p className="text-muted-foreground text-center mb-4">{error}</p>
          <Button onClick={loadData}>Try Again</Button>
        </CardContent>
      </Card>
    );
  }

  const hasPayments = payments.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Payments</h1>
        <p className="text-muted-foreground">
          Track your rent payments and receipts
        </p>
      </div>

      {!hasPayments ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CreditCard className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Payment History</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-sm">
              Payment tracking will be available once you have an active lease.
            </p>
            <Button asChild>
              <Link to="/lease">View Lease</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* RentsNova Score */}
          <RentTrustScoreCard />

          <div className="grid gap-6 lg:grid-cols-2">
            {summary && <NextPaymentCard summary={summary} nextPayment={nextPayment} />}
            {summary && <PaymentStatsCard summary={summary} />}
          </div>

          {/* Rent Payment Ledger */}
          {payments.length > 0 && payments[0].lease_id && (
            <RentPaymentLedger leaseId={payments[0].lease_id} />
          )}

          <PaymentHistoryCard
            payments={payments}
            onDownloadReceipt={handleDownloadReceipt}
            downloadingId={downloadingId}
            onUploadProof={(payment) => {
              setSelectedPayment(payment);
              setUploadDialogOpen(true);
            }}
          />
        </div>
      )}

      {/* Payment Methods Info */}
      <Card className="bg-muted/50">
        <CardContent className="py-4">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div className="text-sm text-muted-foreground">
              <p className="font-medium text-foreground mb-1">
                Payment Methods
              </p>
              <p>
                Contact your landlord for available payment methods (Mobile Money, Bank Transfer, Cash).
                After making payment, upload your proof using the "Upload Proof" button.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Phase 1: Upload Proof Dialog */}
      <UploadProofDialog
        payment={selectedPayment}
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        onSuccess={loadData}
      />
    </div>
  );
}
