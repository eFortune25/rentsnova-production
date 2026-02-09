import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  FileText,
  Upload,
  AlertCircle,
  ArrowLeft,
  Loader2,
  Check,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createLease,
  sendLeaseToTenant,
  type LeaseData
} from "@/services/leases.service";
import { getApplicationById, type Application } from "@/services/applications.service";
import { toast } from "sonner";

interface LeaseTemplateData {
  landlordName: string;
  landlordId: string;
  landlordAddress: string;
  landlordPhone: string;
  landlordEmail: string;
  tenantName: string;
  tenantId: string;
  tenantAddress: string;
  tenantPhone: string;
  tenantEmail: string;
  propertyAddress: string;
  propertyType: string;
  unitDescription: string;
  maxOccupants: number;
  startDate: string;
  endDate: string;
  renewalType: string;
  noticePeriod: number;
  monthlyRent: number;
  currency: string;
  paymentFrequency: string;
  dueDay: number;
  latePaymentPenalty: string;
  securityDeposit: number;
  advanceRentMonths: number;
  electricityPaidBy: string;
  waterPaidBy: string;
  gasPaidBy: string;
  internetPaidBy: string;
  wastePaidBy: string;
  inspectionNoticeHours: number;
  parkingSpaces: number;
  parkingLocation: string;
  parkingType: string;
  terminationNoticePeriod: number;
  governingCity: string;
  governingCountry: string;
  disputeResolution: string;
  petPolicy: string;
  specialTerms: string;
}

export function CreateLeasePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const applicationId = searchParams.get("applicationId");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [application, setApplication] = useState<Application | null>(null);
  const [documentFile, setDocumentFile] = useState<File | null>(null);

  const [formData, setFormData] = useState<LeaseTemplateData>({
    landlordName: "",
    landlordId: "",
    landlordAddress: "",
    landlordPhone: "",
    landlordEmail: "",
    tenantName: "",
    tenantId: "",
    tenantAddress: "",
    tenantPhone: "",
    tenantEmail: "",
    propertyAddress: "",
    propertyType: "apartment",
    unitDescription: "",
    maxOccupants: 1,
    startDate: "",
    endDate: "",
    renewalType: "new_contract",
    noticePeriod: 1,
    monthlyRent: 0,
    currency: "XAF",
    paymentFrequency: "monthly",
    dueDay: 1,
    latePaymentPenalty: "",
    securityDeposit: 0,
    advanceRentMonths: 0,
    electricityPaidBy: "tenant",
    waterPaidBy: "tenant",
    gasPaidBy: "tenant",
    internetPaidBy: "tenant",
    wastePaidBy: "landlord",
    inspectionNoticeHours: 24,
    parkingSpaces: 0,
    parkingLocation: "",
    parkingType: "unsecured",
    terminationNoticePeriod: 1,
    governingCity: "",
    governingCountry: "Cameroon",
    disputeResolution: "mediation",
    petPolicy: "",
    specialTerms: "",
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
          tenantName: data.tenant?.full_name || "",
          tenantEmail: data.tenant?.email || "",
          propertyAddress: `${data.unit?.property?.name || ""}, ${data.unit?.property?.city || ""}`,
        }));
      }
    } catch (error) {
      console.error("Error loading application:", error);
      toast.error("Failed to load application");
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (field: keyof LeaseTemplateData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      toast.error("Only PDF files are allowed");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB");
      return;
    }

    setDocumentFile(file);
    toast.success("Document ready for upload");
  };

  const uploadDocument = async (): Promise<string | null> => {
    if (!documentFile) return null;

    try {
      const { supabase } = await import("@/lib/supabase");

      const fileExt = documentFile.name.split(".").pop();
      const fileName = `${Math.random().toString(36).substring(2)}_${Date.now()}.${fileExt}`;
      const filePath = `leases/${fileName}`;

      const { data, error } = await supabase.storage
        .from("documents")
        .upload(filePath, documentFile);

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from("documents")
        .getPublicUrl(filePath);

      return urlData.publicUrl;
    } catch (error) {
      console.error("Error uploading document:", error);
      toast.error("Failed to upload document");
      return null;
    }
  };

  const calculateDuration = () => {
    if (!formData.startDate || !formData.endDate) return "";
    const start = new Date(formData.startDate);
    const end = new Date(formData.endDate);
    const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    return `${months} month${months !== 1 ? 's' : ''}`;
  };

  const isFormValid = () => {
    if (!formData.startDate || !formData.endDate) return false;
    if (formData.monthlyRent <= 0) return false;
    if (!formData.tenantName || !formData.propertyAddress) return false;
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!application) {
      toast.error("No application selected");
      return;
    }

    if (!isFormValid()) {
      toast.error("Please fill all required fields");
      return;
    }

    try {
      setIsSaving(true);

      let uploadedDocUrl = null;
      if (documentFile) {
        uploadedDocUrl = await uploadDocument();
      }

      const leaseData: LeaseData = {
        applicationId: application.id,
        tenantId: application.tenant_id,
        landlordId: application.landlord_id,
        unitId: application.unit_id,
        propertyId: application.unit?.property?.id || "",
        startDate: formData.startDate,
        endDate: formData.endDate,
        monthlyRent: formData.monthlyRent,
        securityDeposit: formData.securityDeposit,
        dueDay: formData.dueDay,
        utilitiesIncluded: {
          water: formData.waterPaidBy === "landlord",
          electricity: formData.electricityPaidBy === "landlord",
          internet: formData.internetPaidBy === "landlord",
          gas: formData.gasPaidBy === "landlord",
        },
        petPolicy: formData.petPolicy || undefined,
        parkingSpaces: formData.parkingSpaces,
        specialTerms: formData.specialTerms || undefined,
        leaseDocumentUrl: uploadedDocUrl || undefined,
      };

      const lease = await createLease(leaseData);

      toast.success("Lease created successfully!");

      if (window.confirm("Would you like to send this lease to the tenant for signature?")) {
        await sendLeaseToTenant(lease.id);
        toast.success("Lease sent to tenant!");
      }

      navigate("/applications-manage");
    } catch (error) {
      console.error("Error creating lease:", error);
      toast.error("Failed to create lease");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!application) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <FileText className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">No Application Selected</h3>
          <p className="text-muted-foreground text-center mb-4 max-w-sm">
            Please select an approved application to create a lease.
          </p>
          <Button onClick={() => navigate("/applications-manage")}>
            Go to Applications
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/applications-manage")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">Create Lease</h1>
          <p className="text-muted-foreground">
            Create a lease agreement for {application.tenant?.full_name}
          </p>
        </div>
      </div>

      <Card className="border-yellow-500 bg-yellow-50 dark:bg-yellow-950">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-yellow-900 dark:text-yellow-100 mb-1">Legal Disclaimer</h3>
              <p className="text-sm text-yellow-700 dark:text-yellow-300">
                This lease template is provided by <strong>RENTSNOVA</strong> for informational purposes only and does not constitute legal advice.
                Laws vary by country and locality. Users must adapt the document to their jurisdiction and may consult a legal professional.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <form onSubmit={handleSubmit}>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            {/* Continue with remaining cards... */}
            <Card>
              <CardHeader>
                <CardTitle>1. Parties</CardTitle>
                <CardDescription>Landlord and Tenant Information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-3">Landlord Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <Label htmlFor="landlordName">Full Name *</Label>
                      <Input id="landlordName" value={formData.landlordName} onChange={(e) => handleInputChange('landlordName', e.target.value)} required />
                    </div>
                    <div>
                      <Label htmlFor="landlordId">ID / Registration No.</Label>
                      <Input id="landlordId" value={formData.landlordId} onChange={(e) => handleInputChange('landlordId', e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="landlordPhone">Phone</Label>
                      <Input id="landlordPhone" type="tel" value={formData.landlordPhone} onChange={(e) => handleInputChange('landlordPhone', e.target.value)} />
                    </div>
                    <div className="col-span-2">
                      <Label htmlFor="landlordAddress">Address</Label>
                      <Input id="landlordAddress" value={formData.landlordAddress} onChange={(e) => handleInputChange('landlordAddress', e.target.value)} />
                    </div>
                    <div className="col-span-2">
                      <Label htmlFor="landlordEmail">Email</Label>
                      <Input id="landlordEmail" type="email" value={formData.landlordEmail} onChange={(e) => handleInputChange('landlordEmail', e.target.value)} />
                    </div>
                  </div>
                </div>
                <Separator />
                <div>
                  <h3 className="font-semibold mb-3">Tenant Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <Label htmlFor="tenantName">Full Name *</Label>
                      <Input id="tenantName" value={formData.tenantName} onChange={(e) => handleInputChange('tenantName', e.target.value)} required />
                    </div>
                    <div>
                      <Label htmlFor="tenantId">ID / Registration No.</Label>
                      <Input id="tenantId" value={formData.tenantId} onChange={(e) => handleInputChange('tenantId', e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="tenantPhone">Phone</Label>
                      <Input id="tenantPhone" type="tel" value={formData.tenantPhone} onChange={(e) => handleInputChange('tenantPhone', e.target.value)} />
                    </div>
                    <div className="col-span-2">
                      <Label htmlFor="tenantAddress">Address</Label>
                      <Input id="tenantAddress" value={formData.tenantAddress} onChange={(e) => handleInputChange('tenantAddress', e.target.value)} />
                    </div>
                    <div className="col-span-2">
                      <Label htmlFor="tenantEmail">Email</Label>
                      <Input id="tenantEmail" type="email" value={formData.tenantEmail} onChange={(e) => handleInputChange('tenantEmail', e.target.value)} />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>2. Property</CardTitle>
                <CardDescription>Property Details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="propertyAddress">Property Full Address *</Label>
                  <Input id="propertyAddress" value={formData.propertyAddress} onChange={(e) => handleInputChange('propertyAddress', e.target.value)} placeholder="Street, City, Region, Country" required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="propertyType">Property Type</Label>
                    <Select value={formData.propertyType} onValueChange={(value) => handleInputChange('propertyType', value)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="studio">Studio</SelectItem>
                        <SelectItem value="apartment">Apartment</SelectItem>
                        <SelectItem value="house">House</SelectItem>
                        <SelectItem value="duplex">Duplex</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="maxOccupants">Maximum Occupants</Label>
                    <Input id="maxOccupants" type="number" min="1" value={formData.maxOccupants} onChange={(e) => handleInputChange('maxOccupants', Number(e.target.value))} />
                  </div>
                </div>
                <div>
                  <Label htmlFor="unitDescription">Unit Description</Label>
                  <Textarea id="unitDescription" value={formData.unitDescription} onChange={(e) => handleInputChange('unitDescription', e.target.value)} placeholder="E.g., 2 bedrooms, 1 bathroom, kitchen, living room..." rows={3} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>3. Lease Term</CardTitle>
                <CardDescription>Duration and Renewal</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="startDate">Start Date *</Label>
                    <Input id="startDate" type="date" value={formData.startDate} onChange={(e) => handleInputChange('startDate', e.target.value)} required />
                  </div>
                  <div>
                    <Label htmlFor="endDate">End Date *</Label>
                    <Input id="endDate" type="date" value={formData.endDate} onChange={(e) => handleInputChange('endDate', e.target.value)} min={formData.startDate} required />
                  </div>
                </div>
                {formData.startDate && formData.endDate && (
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground">Lease Duration: <span className="font-semibold text-foreground">{calculateDuration()}</span></p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="renewalType">Renewal Type</Label>
                    <Select value={formData.renewalType} onValueChange={(value) => handleInputChange('renewalType', value)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="automatic">Automatic Renewal</SelectItem>
                        <SelectItem value="new_contract">New Contract Required</SelectItem>
                        <SelectItem value="no_renewal">No Renewal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="noticePeriod">Notice Period (Months)</Label>
                    <Input id="noticePeriod" type="number" min="1" value={formData.noticePeriod} onChange={(e) => handleInputChange('noticePeriod', Number(e.target.value))} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>4. Rent & Deposit</CardTitle>
                <CardDescription>Payment Terms</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <Label htmlFor="monthlyRent">Monthly Rent *</Label>
                    <Input id="monthlyRent" type="number" min="0" value={formData.monthlyRent || ""} onChange={(e) => handleInputChange('monthlyRent', Number(e.target.value))} required />
                  </div>
                  <div>
                    <Label htmlFor="currency">Currency</Label>
                    <Select value={formData.currency} onValueChange={(value) => handleInputChange('currency', value)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="XAF">XAF (FCFA)</SelectItem>
                        <SelectItem value="USD">USD</SelectItem>
                        <SelectItem value="EUR">EUR</SelectItem>
                        <SelectItem value="GHS">GHS (Cedi)</SelectItem>
                        <SelectItem value="NGN">NGN (Naira)</SelectItem>
                        <SelectItem value="ZAR">ZAR (Rand)</SelectItem>
                        <SelectItem value="KES">KES (Shilling)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="paymentFrequency">Payment Frequency</Label>
                    <Select value={formData.paymentFrequency} onValueChange={(value) => handleInputChange('paymentFrequency', value)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="annually">Annually</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="dueDay">Payment Due Day</Label>
                    <Input id="dueDay" type="number" min="1" max="28" value={formData.dueDay} onChange={(e) => handleInputChange('dueDay', Number(e.target.value))} />
                  </div>
                </div>
                <div>
                  <Label htmlFor="latePaymentPenalty">Late Payment Penalty (Optional)</Label>
                  <Input id="latePaymentPenalty" value={formData.latePaymentPenalty} onChange={(e) => handleInputChange('latePaymentPenalty', e.target.value)} placeholder="E.g., 5% per month or 10,000 XAF flat fee" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="securityDeposit">Security Deposit</Label>
                    <Input id="securityDeposit" type="number" min="0" value={formData.securityDeposit || ""} onChange={(e) => handleInputChange('securityDeposit', Number(e.target.value))} />
                  </div>
                  <div>
                    <Label htmlFor="advanceRentMonths">Advance Rent (Months)</Label>
                    <Input id="advanceRentMonths" type="number" min="0" value={formData.advanceRentMonths} onChange={(e) => handleInputChange('advanceRentMonths', Number(e.target.value))} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>5. Utilities</CardTitle>
                <CardDescription>Who pays for each utility</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { key: 'electricity', label: 'Electricity' },
                    { key: 'water', label: 'Water' },
                    { key: 'gas', label: 'Gas' },
                    { key: 'internet', label: 'Internet' },
                    { key: 'waste', label: 'Waste Collection' },
                  ].map(({ key, label }) => (
                    <div key={key} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <Label>{label}</Label>
                      <Select value={formData[`${key}PaidBy` as keyof LeaseTemplateData] as string} onValueChange={(value) => handleInputChange(`${key}PaidBy` as keyof LeaseTemplateData, value)}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="landlord">Paid by Landlord</SelectItem>
                          <SelectItem value="tenant">Paid by Tenant</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>6. Parking</CardTitle>
                <CardDescription>Parking arrangements</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="parkingSpaces">Number of Parking Spaces</Label>
                    <Input id="parkingSpaces" type="number" min="0" value={formData.parkingSpaces} onChange={(e) => handleInputChange('parkingSpaces', Number(e.target.value))} />
                  </div>
                  <div>
                    <Label htmlFor="parkingType">Parking Type</Label>
                    <Select value={formData.parkingType} onValueChange={(value) => handleInputChange('parkingType', value)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="secured">Secured</SelectItem>
                        <SelectItem value="unsecured">Unsecured</SelectItem>
                        <SelectItem value="shared">Shared</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="parkingLocation">Parking Location</Label>
                  <Input id="parkingLocation" value={formData.parkingLocation} onChange={(e) => handleInputChange('parkingLocation', e.target.value)} placeholder="E.g., On-site, Street, Garage" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>7. Maintenance & Access</CardTitle>
                <CardDescription>Inspection and maintenance rights</CardDescription>
              </CardHeader>
              <CardContent>
                <div>
                  <Label htmlFor="inspectionNoticeHours">Inspection Notice Period (Hours)</Label>
                  <Input id="inspectionNoticeHours" type="number" min="1" value={formData.inspectionNoticeHours} onChange={(e) => handleInputChange('inspectionNoticeHours', Number(e.target.value))} />
                  <p className="text-xs text-muted-foreground mt-1">Minimum notice required before landlord inspections</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>8. Termination</CardTitle>
                <CardDescription>Lease termination terms</CardDescription>
              </CardHeader>
              <CardContent>
                <div>
                  <Label htmlFor="terminationNoticePeriod">Termination Notice Period (Months)</Label>
                  <Input id="terminationNoticePeriod" type="number" min="1" value={formData.terminationNoticePeriod} onChange={(e) => handleInputChange('terminationNoticePeriod', Number(e.target.value))} />
                  <p className="text-xs text-muted-foreground mt-1">Notice required before early termination</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>9. Legal</CardTitle>
                <CardDescription>Governing law and dispute resolution</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="governingCity">Governing City</Label>
                    <Input id="governingCity" value={formData.governingCity} onChange={(e) => handleInputChange('governingCity', e.target.value)} placeholder="E.g., Yaoundé, Lagos, Nairobi" />
                  </div>
                  <div>
                    <Label htmlFor="governingCountry">Governing Country</Label>
                    <Input id="governingCountry" value={formData.governingCountry} onChange={(e) => handleInputChange('governingCountry', e.target.value)} />
                  </div>
                </div>
                <div>
                  <Label htmlFor="disputeResolution">Dispute Resolution Method</Label>
                  <Select value={formData.disputeResolution} onValueChange={(value) => handleInputChange('disputeResolution', value)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="amicable">Amicable Settlement</SelectItem>
                      <SelectItem value="mediation">Mediation</SelectItem>
                      <SelectItem value="arbitration">Arbitration</SelectItem>
                      <SelectItem value="court">Court Litigation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>10. Additional Terms & Document</CardTitle>
                <CardDescription>Special conditions and lease document upload</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="petPolicy">Pet Policy</Label>
                  <Textarea
                    id="petPolicy"
                    value={formData.petPolicy}
                    onChange={(e) => handleInputChange('petPolicy', e.target.value)}
                    placeholder="e.g., No pets allowed, Small pets allowed with deposit, etc."
                    rows={2}
                  />
                </div>

                <div>
                  <Label htmlFor="specialTerms">Special Terms & Conditions</Label>
                  <Textarea
                    id="specialTerms"
                    value={formData.specialTerms}
                    onChange={(e) => handleInputChange('specialTerms', e.target.value)}
                    placeholder="Any additional terms or conditions..."
                    rows={4}
                  />
                </div>

                <Separator />

                <div>
                  <Label htmlFor="document" className="cursor-pointer">
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-primary transition-colors">
                      <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                      <p className="text-sm font-medium mb-1">
                        {documentFile ? documentFile.name : "Click to upload lease document (optional)"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        PDF only, max 10MB
                      </p>
                    </div>
                  </Label>
                  <Input
                    id="document"
                    type="file"
                    accept=".pdf"
                    onChange={handleDocumentUpload}
                    className="hidden"
                  />
                </div>

                {documentFile && (
                  <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950 rounded-lg">
                    <Check className="h-5 w-5 text-green-600" />
                    <p className="text-sm text-green-700 dark:text-green-400">
                      Document ready: {documentFile.name}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Monthly Rent</p>
                  <p className="text-2xl font-bold text-primary">
                    {formData.monthlyRent?.toLocaleString() || 0} {formData.currency}
                  </p>
                </div>

                <Separator />

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Security Deposit</span>
                    <span className="font-medium">{formData.securityDeposit?.toLocaleString() || 0} {formData.currency}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Due Day</span>
                    <span className="font-medium">{formData.dueDay} of each month</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Property</span>
                    <span className="font-medium">{application.unit?.property?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Unit</span>
                    <span className="font-medium">{application.unit?.label}</span>
                  </div>
                </div>

                <Separator />

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSaving || !isFormValid()}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating Lease...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Create Lease
                    </>
                  )}
                </Button>

                <p className="text-xs text-muted-foreground text-center">
                  {!isFormValid() ? (
                    <span className="text-orange-600 dark:text-orange-400 font-medium">
                      Fill all required fields (marked with *) to continue
                    </span>
                  ) : (
                    "After creating, you can send the lease to the tenant for signature"
                  )}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
