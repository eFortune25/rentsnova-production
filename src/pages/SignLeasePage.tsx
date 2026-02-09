import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FileText,
  Calendar,
  DollarSign,
  Download,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  Eye,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SignaturePad } from "@/components/SignaturePad";
import {
  getLeaseById,
  tenantSignLease,
  landlordSignLease,
  type Lease
} from "@/services/leases.service";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export function SignLeasePage() {
  const { leaseId } = useParams<{ leaseId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [lease, setLease] = useState<Lease | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigning, setIsSigning] = useState(false);
  const [signatureData, setSignatureData] = useState<string>("");
  const [showSignDialog, setShowSignDialog] = useState(false);
  const [fullName, setFullName] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Determine if current user is landlord or tenant
  const isLandlord = user?.role === "landlord" || user?.role === "admin";
  const isTenant = user?.role === "tenant";

  useEffect(() => {
    if (leaseId) {
      loadLease();
    }
  }, [leaseId]);

  useEffect(() => {
    // Pre-fill name if available
    if (user?.fullName) {
      setFullName(user.fullName);
    }
  }, [user]);

  const loadLease = async () => {
    if (!leaseId) return;

    try {
      setIsLoading(true);
      const data = await getLeaseById(leaseId);
      setLease(data);
    } catch (error) {
      console.error("Error loading lease:", error);
      toast.error("Failed to load lease");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignatureSave = (data: string) => {
    setSignatureData(data);
  };

  const handleSign = async () => {
    if (!lease || !signatureData || !fullName.trim() || !agreedToTerms) {
      toast.error("Please complete all required fields");
      return;
    }

    // Get the PDF URL to stamp
    const pdfUrl = lease.current_pdf_url || lease.original_pdf_url || lease.lease_document_url;
    if (!pdfUrl) {
      toast.error("No lease document found");
      return;
    }

    try {
      setIsSigning(true);

      if (isLandlord) {
        await landlordSignLease(lease.id, signatureData, fullName, pdfUrl);
        toast.success("Lease signed successfully! The lease is now fully signed.");
        setShowSignDialog(false);
        navigate("/leases");
      } else {
        await tenantSignLease(lease.id, signatureData, fullName, pdfUrl);
        toast.success("Lease signed successfully! Waiting for landlord signature.");
        setShowSignDialog(false);
        navigate("/lease");
      }
    } catch (error) {
      console.error("Error signing lease:", error);
      toast.error("Failed to sign lease. Please try again.");
    } finally {
      setIsSigning(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price);
  };

  const getPdfUrl = () => {
    return lease?.current_pdf_url || lease?.original_pdf_url || lease?.lease_document_url;
  };

  const canSign = () => {
    if (!lease) return false;

    if (isTenant) {
      return lease.status === 'SENT_TO_TENANT' && !lease.tenant_signed_at;
    }

    if (isLandlord) {
      return lease.status === 'TENANT_SIGNED' && !lease.landlord_signed_at;
    }

    return false;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!lease) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <FileText className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">Lease Not Found</h3>
          <Button onClick={() => navigate("/lease")}>Go to Lease Page</Button>
        </CardContent>
      </Card>
    );
  }

  const pdfUrl = getPdfUrl();

  return (
    <div className="container max-w-6xl py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Sign Lease Agreement</h1>
        <p className="text-muted-foreground mt-2">
          {isLandlord ? "Review and co-sign the lease agreement" : "Review and sign your lease agreement"}
        </p>
      </div>

      {/* No PDF Error */}
      {!pdfUrl && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" />
              <div>
                <h3 className="font-semibold text-destructive">No Lease Document</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  No PDF document has been uploaded for this lease. Please contact your landlord.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lease Document Viewer */}
      {pdfUrl && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Lease Document</CardTitle>
                <CardDescription>Review the complete lease agreement below</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(pdfUrl, '_blank')}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open in New Tab
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = pdfUrl;
                    link.download = `Lease_${lease.id}.pdf`;
                    link.click();
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download PDF
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="border rounded-lg overflow-hidden bg-gray-50">
              <iframe
                src={pdfUrl}
                className="w-full h-[600px]"
                title="Lease Agreement PDF"
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              💡 If the PDF doesn't display, use the "Open in New Tab" button above
            </p>
          </CardContent>
        </Card>
      )}

      {/* Lease Details */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Property Information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Property Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Property</p>
              <p className="font-medium">{lease.unit?.property?.name || "N/A"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Unit</p>
              <p className="font-medium">{lease.unit?.label || "N/A"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Location</p>
              <p className="font-medium">{lease.unit?.property?.city || "N/A"}</p>
            </div>
          </CardContent>
        </Card>

        {/* Lease Terms */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Lease Terms</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Lease Period</p>
              <p className="font-medium">
                {formatDate(lease.start_date)} - {lease.end_date ? formatDate(lease.end_date) : "Month-to-Month"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Monthly Rent</p>
              <p className="font-medium">{formatPrice(lease.monthly_rent)} XAF</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Security Deposit</p>
              <p className="font-medium">{formatPrice(lease.security_deposit)} XAF</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Signature Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Signature Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              {lease.tenant_signed_at ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <XCircle className="h-5 w-5 text-gray-400" />
              )}
              <div>
                <p className="font-medium">Tenant</p>
                {lease.tenant_signed_at ? (
                  <p className="text-sm text-green-600">
                    Signed on {formatDate(lease.tenant_signed_at)}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">Not signed yet</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {lease.landlord_signed_at ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <XCircle className="h-5 w-5 text-gray-400" />
              )}
              <div>
                <p className="font-medium">Landlord</p>
                {lease.landlord_signed_at ? (
                  <p className="text-sm text-green-600">
                    Signed on {formatDate(lease.landlord_signed_at)}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">Not signed yet</p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-end gap-3">
        <Button
          variant="outline"
          onClick={() => navigate(isLandlord ? "/leases" : "/lease")}
        >
          Cancel
        </Button>
        {canSign() && pdfUrl && (
          <Button
            onClick={() => setShowSignDialog(true)}
            size="lg"
            className="bg-green-600 hover:bg-green-700"
          >
            Sign Lease Agreement
          </Button>
        )}
      </div>

      {/* Sign Dialog */}
      <Dialog open={showSignDialog} onOpenChange={setShowSignDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Sign Lease Agreement</DialogTitle>
            <DialogDescription>
              Please review the lease document above, then provide your signature and details below.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="fullName">
                Full Legal Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full legal name"
                required
              />
            </div>

            {/* Signature Pad */}
            <div className="space-y-2">
              <Label>
                Signature <span className="text-destructive">*</span>
              </Label>
              <SignaturePad onSave={handleSignatureSave} />
              <p className="text-xs text-muted-foreground">
                Draw your signature in the box above
              </p>
            </div>

            {/* Agreement Checkbox */}
            <div className="flex items-start gap-3 p-4 bg-muted/50 rounded-lg">
              <input
                type="checkbox"
                id="agreeTerms"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                className="mt-1 h-4 w-4"
              />
              <label htmlFor="agreeTerms" className="text-sm cursor-pointer">
                <span className="font-medium">I agree to the terms and conditions</span>
                <br />
                <span className="text-muted-foreground">
                  By signing, I confirm that I have read, understood, and agree to all terms outlined in the lease agreement above.
                  I acknowledge that this is a legally binding document.
                </span>
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowSignDialog(false);
                setSignatureData("");
                setAgreedToTerms(false);
              }}
              disabled={isSigning}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSign}
              disabled={isSigning || !signatureData || !fullName.trim() || !agreedToTerms}
              className="bg-green-600 hover:bg-green-700"
            >
              {isSigning ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Signing...
                </>
              ) : (
                "Sign & Submit"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
