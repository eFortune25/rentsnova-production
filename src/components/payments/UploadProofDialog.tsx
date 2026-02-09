import { useState, useEffect } from "react";
import { Upload, X, Loader2, FileText, Image as ImageIcon, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { uploadPaymentProof, type Payment } from "@/services/payments.service";
import { toast } from "sonner";

interface UploadProofDialogProps {
  payment: Payment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const PAYMENT_METHODS = [
  "MTN Mobile Money",
  "Orange Money",
  "Bank Transfer",
  "Cash",
  "Check",
  "Other",
];

export function UploadProofDialog({
  payment,
  open,
  onOpenChange,
  onSuccess,
}: UploadProofDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [comment, setComment] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Initialize amount paid with payment amount when dialog opens
  useEffect(() => {
    if (open && payment) {
      setAmountPaid(payment.amount.toString());
    }
  }, [open, payment]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files?.[0]) {
      handleFileSelect(files[0]);
    }
  };

  const handleFileSelect = (selectedFile: File) => {
    // Validate file type
    const validTypes = ["image/jpeg", "image/png", "image/jpg", "application/pdf"];
    if (!validTypes.includes(selectedFile.type)) {
      toast.error("Invalid file type. Please upload an image (JPG, PNG) or PDF.");
      return;
    }

    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (selectedFile.size > maxSize) {
      toast.error("File too large. Maximum size is 5MB.");
      return;
    }

    setFile(selectedFile);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files?.[0]) {
      handleFileSelect(files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!payment) {
      toast.error("No payment selected");
      return;
    }

    if (!file) {
      toast.error("Please select a file to upload");
      return;
    }

    if (!paymentMethod) {
      toast.error("Please select a payment method");
      return;
    }

    if (!paymentDate) {
      toast.error("Please select the payment date");
      return;
    }

    if (!amountPaid || Number.parseFloat(amountPaid) <= 0) {
      toast.error("Please enter the amount paid");
      return;
    }

    try {
      setUploading(true);

      await uploadPaymentProof({
        paymentId: payment.id,
        file,
        notes: comment || undefined,
        paid_date: paymentDate,
        amount_paid: Number.parseFloat(amountPaid),
        payment_method: paymentMethod,
      });

      toast.success("Payment proof uploaded successfully! Waiting for landlord approval.");

      // Reset form
      setFile(null);
      setPaymentMethod("");
      setReferenceNumber("");
      setPaymentDate("");
      setAmountPaid("");
      setComment("");

      // Close dialog
      onOpenChange(false);

      // Trigger refresh
      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error("Error uploading proof:", error);
      toast.error("Failed to upload payment proof. Please try again.");
    } finally {
      setUploading(false);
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle>Upload Payment Proof</DialogTitle>
          <DialogDescription>
            Upload proof of payment for landlord verification
          </DialogDescription>
        </DialogHeader>

        {payment && (
          <div className="bg-muted/50 p-4 rounded-lg space-y-2">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Amount:</span>
              <span className="font-semibold">{formatAmount(payment.amount)} XAF</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Due Date:</span>
              <span className="font-medium">{formatDate(payment.due_date)}</span>
            </div>
            {payment.period_label && (
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Period:</span>
                <span className="font-medium">{payment.period_label}</span>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* File Upload */}
          <div>
            <Label>Payment Proof (Image or PDF)</Label>
            <div
              className={cn(
                "mt-2 border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors",
                dragActive
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-primary/50",
                file && "border-green-500 bg-green-50 dark:bg-green-950"
              )}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => document.getElementById("file-upload")?.click()}
            >
              {file ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-center">
                    {file.type === "application/pdf" ? (
                      <FileText className="h-12 w-12 text-green-600" />
                    ) : (
                      <ImageIcon className="h-12 w-12 text-green-600" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-green-700 dark:text-green-400">
                      {file.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                    }}
                  >
                    <X className="h-4 w-4 mr-2" />
                    Remove
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <Upload className="h-12 w-12 mx-auto text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">
                      Drop your file here, or click to browse
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      JPG, PNG or PDF (max 5MB)
                    </p>
                  </div>
                </div>
              )}
              <input
                id="file-upload"
                type="file"
                className="hidden"
                accept="image/jpeg,image/png,image/jpg,application/pdf"
                onChange={handleFileInput}
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <Label htmlFor="payment-method">Payment Method *</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger id="payment-method" className="mt-2">
                <SelectValue placeholder="Select payment method" />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    {method}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Reference Number */}
          <div>
            <Label htmlFor="reference-number">
              Reference Number <span className="text-muted-foreground">(Optional)</span>
            </Label>
            <Input
              id="reference-number"
              type="text"
              placeholder="Transaction ID or reference"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="mt-2"
            />
          </div>

          {/* Payment Date */}
          <div>
            <Label htmlFor="payment-date">Payment Date *</Label>
            <Input
              id="payment-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              max={new Date().toISOString().split("T")[0]}
              className="mt-2"
            />
          </div>

          {/* Amount Paid */}
          <div>
            <Label htmlFor="amount-paid">Amount Paid *</Label>
            <Input
              id="amount-paid"
              type="number"
              placeholder="Enter amount paid"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              min="0"
              step="0.01"
              className="mt-2"
            />
          </div>

          {/* Comment */}
          <div>
            <Label htmlFor="comment">
              Comment <span className="text-muted-foreground">(Optional)</span>
            </Label>
            <Textarea
              id="comment"
              placeholder="Any additional information..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="mt-2"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={uploading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={uploading || !file || !paymentMethod || !paymentDate || !amountPaid}>
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Submit Proof
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
