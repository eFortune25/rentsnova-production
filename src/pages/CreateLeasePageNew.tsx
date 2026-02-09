import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  FileText,
  Upload,
  ArrowLeft,
  Loader2,
  Download,
  CheckCircle2,
  AlertCircle,
  Send,
  Eye,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  createDraftLease,
  uploadLeasePDF,
  sendLeaseToTenant,
  downloadLeaseTemplate,
} from "@/services/leases.service";
import { getApplicationById, type Application } from "@/services/applications.service";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

export function CreateLeasePageNew() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const applicationId = searchParams.get("applicationId");

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [application, setApplication] = useState<Application | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [createdLeaseId, setCreatedLeaseId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<"idle" | "uploading" | "success">("idle");

  const [formData, setFormData] = useState({
    startDate: "",
    endDate: "",
    monthlyRent: 0,
    securityDeposit: 0,
    dueDay: 1,
  });

  useEffect(() => {
    if (applicationId) {
      loadApplication();
    }
  }, [applicationId]);

  const loadApplication = async () => {
    if (!applicationId) return;

    try {
      setIsLoading(true);
      const data = await getApplicationById(applicationId);
      setApplication(data);

      // Pre-fill data from application
      if (data.unit?.rent_amount) {
        setFormData(prev => ({
          ...prev,
          monthlyRent: data.unit?.rent_amount || 0,
          securityDeposit: (data.unit?.rent_amount || 0) * 2,
        }));
      }
    } catch (error) {
      console.error("Error loading application:", error);
      toast.error("Failed to load application");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      await downloadLeaseTemplate();
      toast.success("Template downloaded successfully!");
    } catch (error) {
      console.error("Error downloading template:", error);
      toast.error("Failed to download template");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (file.type !== "application/pdf") {
      toast.error("Please upload a PDF file");
      return;
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error("File size must be less than 10MB");
      return;
    }

    setPdfFile(file);

    // Create preview URL
    const url = URL.createObjectURL(file);
    setPdfPreviewUrl(url);

    toast.success("PDF selected. Ready to upload!");
  };

  const handleCreateLease = async () => {
    if (!application) {
      toast.error("No application selected");
      return;
    }

    if (!formData.startDate || !formData.endDate) {
      toast.error("Please provide lease start and end dates");
      return;
    }

    if (!formData.monthlyRent || formData.monthlyRent <= 0) {
      toast.error("Please provide valid monthly rent");
      return;
    }

    // Validate required fields for payment generation
    if (!application.tenant_id) {
      toast.error("Invalid application: Missing tenant information");
      return;
    }

    if (!application.unit_id) {
      toast.error("Invalid application: Missing unit information");
      return;
    }

    if (!application.unit?.property?.id) {
      toast.error("Invalid application: Missing property information");
      console.error("Application data:", application);
      return;
    }

    try {
      setIsSaving(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Create draft lease with validated fields
      const lease = await createDraftLease({
        applicationId: application.id,
        tenantId: application.tenant_id,
        landlordId: user.id,
        unitId: application.unit_id,
        propertyId: application.unit.property.id, // Now guaranteed to be non-null
        startDate: formData.startDate,
        endDate: formData.endDate,
        monthlyRent: formData.monthlyRent,
        securityDeposit: formData.securityDeposit,
        dueDay: formData.dueDay,
      });

      setCreatedLeaseId(lease.id);
      toast.success("Lease created! Now upload the PDF document.");
    } catch (error) {
      console.error("Error creating lease:", error);
      toast.error("Failed to create lease");
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadPDF = async () => {
    if (!pdfFile || !createdLeaseId) return;

    try {
      setUploadProgress("uploading");
      const documentUrl = await uploadLeasePDF(pdfFile, createdLeaseId);
      setUploadProgress("success");
      toast.success("PDF uploaded successfully!");
    } catch (error) {
      console.error("Error uploading PDF:", error);
      toast.error("Failed to upload PDF");
      setUploadProgress("idle");
    }
  };

  const handleSendToTenant = async () => {
    if (!createdLeaseId) return;

    try {
      await sendLeaseToTenant(createdLeaseId);
      toast.success("Lease sent to tenant for signature!");
      navigate("/leases");
    } catch (error) {
      console.error("Error sending lease:", error);
      toast.error("Failed to send lease to tenant");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container max-w-5xl py-8">
      {/* Header */}
      <div className="mb-8">
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <h1 className="text-3xl font-bold">Create Lease Agreement</h1>
        <p className="text-gray-600 mt-2">
          Download the template, customize it, and upload the signed PDF
        </p>
      </div>

      {/* Workflow Steps */}
      <div className="grid gap-6">
        {/* Step 1: Download Template */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                1
              </div>
              <div>
                <CardTitle>Download Lease Template</CardTitle>
                <CardDescription>
                  Get our standard lease agreement template
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button onClick={handleDownloadTemplate} className="w-full sm:w-auto">
              <Download className="w-4 h-4 mr-2" />
              Download Sample Lease Agreement
            </Button>
            <p className="text-sm text-gray-500 mt-3">
              💡 Customize the downloaded template with your specific terms, then convert it to PDF
            </p>
          </CardContent>
        </Card>

        {/* Step 2: Create Draft Lease */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                2
              </div>
              <div>
                <CardTitle>Lease Information</CardTitle>
                <CardDescription>
                  Provide basic lease details
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Application Info */}
            {application && (
              <div className="p-4 bg-blue-50 rounded-lg space-y-2">
                <p className="text-sm font-medium">Tenant: {application.tenant?.full_name}</p>
                <p className="text-sm text-gray-600">
                  Property: {application.unit?.property?.name}
                </p>
                <p className="text-sm text-gray-600">
                  Unit: {application.unit?.label}
                </p>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startDate">Lease Start Date *</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                  required
                />
              </div>

              <div>
                <Label htmlFor="endDate">Lease End Date *</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                  required
                />
              </div>

              <div>
                <Label htmlFor="monthlyRent">Monthly Rent (XAF) *</Label>
                <Input
                  id="monthlyRent"
                  type="number"
                  value={formData.monthlyRent}
                  onChange={(e) => setFormData(prev => ({ ...prev, monthlyRent: Number(e.target.value) }))}
                  required
                />
              </div>

              <div>
                <Label htmlFor="securityDeposit">Security Deposit (XAF) *</Label>
                <Input
                  id="securityDeposit"
                  type="number"
                  value={formData.securityDeposit}
                  onChange={(e) => setFormData(prev => ({ ...prev, securityDeposit: Number(e.target.value) }))}
                  required
                />
              </div>

              <div>
                <Label htmlFor="dueDay">Payment Due Day</Label>
                <Select
                  value={formData.dueDay.toString()}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, dueDay: Number(value) }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 5, 10, 15, 20, 25, 28].map(day => (
                      <SelectItem key={day} value={day.toString()}>
                        Day {day} of month
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!createdLeaseId && (
              <Button
                onClick={handleCreateLease}
                disabled={isSaving || !!createdLeaseId}
                className="w-full sm:w-auto"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4 mr-2" />
                    Create Draft Lease
                  </>
                )}
              </Button>
            )}

            {createdLeaseId && (
              <div className="flex items-center gap-2 text-green-600">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-medium">Draft lease created successfully!</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 3: Upload PDF */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                3
              </div>
              <div>
                <CardTitle>Upload Customized PDF</CardTitle>
                <CardDescription>
                  Upload the finalized lease document
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {!createdLeaseId && (
              <div className="flex items-center gap-2 text-gray-500 p-4 bg-gray-50 rounded-lg">
                <AlertCircle className="w-5 h-5" />
                <span>Complete Step 2 first to enable PDF upload</span>
              </div>
            )}

            {createdLeaseId && (
              <>
                <div className="border-2 border-dashed rounded-lg p-6">
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                    id="pdf-upload"
                    disabled={uploadProgress === "success"}
                  />
                  <label
                    htmlFor="pdf-upload"
                    className="flex flex-col items-center justify-center cursor-pointer"
                  >
                    {uploadProgress === "success" ? (
                      <div className="text-center">
                        <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto mb-3" />
                        <p className="text-green-600 font-medium">PDF Uploaded Successfully!</p>
                        <p className="text-sm text-gray-500 mt-1">{pdfFile?.name}</p>
                      </div>
                    ) : pdfFile ? (
                      <div className="text-center">
                        <FileText className="w-12 h-12 text-primary mx-auto mb-3" />
                        <p className="text-gray-900 font-medium">{pdfFile.name}</p>
                        <p className="text-sm text-gray-500 mt-1">
                          {(pdfFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-12 h-12 text-gray-400 mb-3" />
                        <p className="text-gray-700 font-medium">
                          Click to upload or drag and drop
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                          PDF only, max 10MB
                        </p>
                      </>
                    )}
                  </label>
                </div>

                {pdfFile && uploadProgress !== "success" && (
                  <Button
                    onClick={handleUploadPDF}
                    disabled={uploadProgress === "uploading"}
                    className="w-full"
                  >
                    {uploadProgress === "uploading" ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Upload PDF to Lease
                      </>
                    )}
                  </Button>
                )}

                {pdfPreviewUrl && (
                  <Button
                    variant="outline"
                    onClick={() => window.open(pdfPreviewUrl, "_blank")}
                    className="w-full"
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    Preview PDF
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Step 4: Send to Tenant */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                4
              </div>
              <div>
                <CardTitle>Send to Tenant</CardTitle>
                <CardDescription>
                  Send the lease for tenant signature
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {uploadProgress !== "success" ? (
              <div className="flex items-center gap-2 text-gray-500 p-4 bg-gray-50 rounded-lg">
                <AlertCircle className="w-5 h-5" />
                <span>Upload PDF first to enable sending to tenant</span>
              </div>
            ) : (
              <Button
                onClick={handleSendToTenant}
                className="w-full sm:w-auto bg-green-600 hover:bg-green-700"
              >
                <Send className="w-4 h-4 mr-2" />
                Send to Tenant for Signature
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
