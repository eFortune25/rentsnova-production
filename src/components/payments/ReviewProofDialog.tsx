import { useState } from "react";
import { CheckCircle2, XCircle, Loader2, Download, Eye } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  approvePaymentProof,
  rejectPaymentProof,
  type PaymentProof,
  type Payment,
} from "@/services/payments.service";
import { toast } from "sonner";

interface ReviewProofDialogProps {
  proof: PaymentProof & { payment?: Payment } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const REJECTION_REASONS = [
  "Proof image/PDF is unclear or unreadable",
  "Incorrect payment amount shown",
  "Wrong payment date on receipt",
  "Receipt does not match tenant name",
  "Receipt does not match property/unit",
  "Duplicate or previously used receipt",
  "Suspected fraudulent document",
  "Other (explain in comment)",
];

export function ReviewProofDialog({
  proof,
  open,
  onOpenChange,
  onSuccess,
}: ReviewProofDialogProps) {
  const [action, setAction] = useState<"approve" | "reject" | null>(null);
  const [comment, setComment] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [processing, setProcessing] = useState(false);

  const handleApprove = async () => {
    if (!proof) return;

    try {
      setProcessing(true);
      await approvePaymentProof(proof.id, comment || undefined);
      toast.success("Payment proof approved! Payment marked as paid.");

      setComment("");
      setAction(null);
      onOpenChange(false);

      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error("Error approving proof:", error);
      toast.error("Failed to approve payment proof. Please try again.");
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!proof) return;

    if (!rejectionReason) {
      toast.error("Please select a rejection reason");
      return;
    }

    // If "Other" is selected, require comment
    if (rejectionReason === "Other (explain in comment)" && !comment.trim()) {
      toast.error("Please provide details in the comment field");
      return;
    }

    try {
      setProcessing(true);
      const fullReason = comment.trim()
        ? `${rejectionReason}\n\nDetails: ${comment.trim()}`
        : rejectionReason;

      await rejectPaymentProof(proof.id, fullReason);
      toast.success("Payment proof rejected. Tenant has been notified.");

      setComment("");
      setRejectionReason("");
      setAction(null);
      onOpenChange(false);

      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error("Error rejecting proof:", error);
      toast.error("Failed to reject payment proof. Please try again.");
    } finally {
      setProcessing(false);
    }
  };

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat("fr-FR").format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const getFileType = (url: string) => {
    if (url.toLowerCase().endsWith(".pdf")) return "pdf";
    return "image";
  };

  if (!proof) return null;

  const payment = proof.payment;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review Payment Proof</DialogTitle>
          <DialogDescription>
            Verify and approve or reject this payment proof
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Payment Details */}
          {payment && (
            <div className="bg-muted/50 p-4 rounded-lg space-y-3">
              <h3 className="font-semibold">Payment Details</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Amount:</span>
                  <p className="font-semibold text-lg">{formatAmount(payment.amount)} XAF</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Due Date:</span>
                  <p className="font-medium">{formatDate(payment.due_date)}</p>
                </div>
                {payment.period_label && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground">Period:</span>
                    <p className="font-medium">{payment.period_label}</p>
                  </div>
                )}
                {payment.unit && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground">Unit:</span>
                    <p className="font-medium">
                      {payment.unit.label} - {payment.unit.property?.name}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          <Separator />

          {/* Proof Details - Phase 1 Simplified */}
          <div className="space-y-3">
            <h3 className="font-semibold">Proof Information</h3>

            <div className="space-y-3 text-sm">
              {/* Tenant-entered payment details */}
              {proof.paid_date && (
                <div className="bg-blue-50 dark:bg-blue-950 p-3 rounded-md border border-blue-200 dark:border-blue-800">
                  <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
                    Tenant-Entered Details
                  </h4>
                  <div className="space-y-2">
                    <div>
                      <p className="text-muted-foreground text-xs">Paid Date</p>
                      <p className="font-medium">{formatDate(proof.paid_date)}</p>
                    </div>
                    {proof.amount_paid && (
                      <div>
                        <p className="text-muted-foreground text-xs">Amount Paid</p>
                        <p className="font-medium">{formatAmount(proof.amount_paid)} XAF</p>
                      </div>
                    )}
                    {proof.payment_method && (
                      <div>
                        <p className="text-muted-foreground text-xs">Payment Method</p>
                        <p className="font-medium">{proof.payment_method}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <p className="text-muted-foreground text-xs">File Name</p>
                <p className="font-medium">{proof.file_name}</p>
              </div>

              <div>
                <p className="text-muted-foreground text-xs">Uploaded</p>
                <p className="text-sm">{formatDate(proof.uploaded_at)}</p>
              </div>

              {proof.notes && (
                <div>
                  <p className="text-muted-foreground text-xs">Tenant Notes</p>
                  <p className="text-sm bg-muted/50 p-3 rounded-md">{proof.notes}</p>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Proof File Preview */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Proof Document</h3>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(proof.file_url, "_blank")}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  Open
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const link = document.createElement("a");
                    link.href = proof.file_url;
                    link.download = `payment-proof-${proof.id}`;
                    link.click();
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              </div>
            </div>

            {getFileType(proof.file_url) === "image" ? (
              <div className="border rounded-lg overflow-hidden bg-muted/50">
                <img
                  src={proof.file_url}
                  alt="Payment proof"
                  className="w-full h-auto max-h-96 object-contain"
                />
              </div>
            ) : (
              <div className="border rounded-lg p-8 text-center bg-muted/50">
                <div className="flex flex-col items-center gap-3">
                  <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                    <Eye className="h-8 w-8 text-primary" />
                  </div>
                  <p className="font-medium">PDF Document</p>
                  <p className="text-sm text-muted-foreground">
                    Click "Open" to view the PDF proof
                  </p>
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* Action Selection */}
          {!action && (
            <div className="flex gap-3">
              <Button
                onClick={() => setAction("approve")}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Approve Payment
              </Button>
              <Button
                onClick={() => setAction("reject")}
                variant="destructive"
                className="flex-1"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Reject Proof
              </Button>
            </div>
          )}

          {/* Approve Form */}
          {action === "approve" && (
            <div className="space-y-4 p-4 border border-green-500 rounded-lg bg-green-50 dark:bg-green-950">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <h4 className="font-semibold text-green-900 dark:text-green-100">
                  Approve Payment Proof
                </h4>
              </div>
              <p className="text-sm text-green-700 dark:text-green-300">
                This will mark the payment as PAID and notify the tenant.
              </p>
              <div>
                <Label htmlFor="approve-comment">
                  Comment <span className="text-muted-foreground">(Optional)</span>
                </Label>
                <Textarea
                  id="approve-comment"
                  placeholder="Add a note for your records..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={2}
                  className="mt-2"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={handleApprove}
                  disabled={processing}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  {processing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Approving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Confirm Approval
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setAction(null);
                    setComment("");
                  }}
                  disabled={processing}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Reject Form */}
          {action === "reject" && (
            <div className="space-y-4 p-4 border border-red-500 rounded-lg bg-red-50 dark:bg-red-950">
              <div className="flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-600" />
                <h4 className="font-semibold text-red-900 dark:text-red-100">
                  Reject Payment Proof
                </h4>
              </div>
              <p className="text-sm text-red-700 dark:text-red-300">
                Please provide a clear reason for rejection. The tenant will be notified.
              </p>
              <div>
                <Label htmlFor="reject-reason">
                  Rejection Reason *
                </Label>
                <Select
                  value={rejectionReason}
                  onValueChange={setRejectionReason}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a reason..." />
                  </SelectTrigger>
                  <SelectContent>
                    {REJECTION_REASONS.map((reason) => (
                      <SelectItem key={reason} value={reason}>
                        {reason}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="reject-comment">
                  Comment <span className="text-muted-foreground">(Optional)</span>
                </Label>
                <Textarea
                  id="reject-comment"
                  placeholder="Explain why the proof is rejected (e.g., unclear image, incorrect amount, wrong date...)"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  className="mt-2"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={handleReject}
                  disabled={processing || !rejectionReason}
                  variant="destructive"
                  className="flex-1"
                >
                  {processing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Rejecting...
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 mr-2" />
                      Confirm Rejection
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setAction(null);
                    setComment("");
                    setRejectionReason("");
                  }}
                  disabled={processing}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        {!action && (
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
