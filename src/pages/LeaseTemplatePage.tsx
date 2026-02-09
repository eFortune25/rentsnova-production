import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Download,
  Printer,
  AlertCircle,
  ArrowLeft,
  Loader2,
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
import { generateStandardLeasePDF } from "@/services/pdf.service";
import { toast } from "sonner";

export interface LeaseTemplateData {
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
  paymentDueDay: number;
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
  signatureDate: string;
}

export function LeaseTemplatePage() {
  const navigate = useNavigate();
  const [isGenerating, setIsGenerating] = useState(false);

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
    paymentDueDay: 1,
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
    signatureDate: new Date().toISOString().split('T')[0],
  });

  const handleInputChange = (field: keyof LeaseTemplateData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const calculateDuration = () => {
    if (!formData.startDate || !formData.endDate) return "";
    const start = new Date(formData.startDate);
    const end = new Date(formData.endDate);
    const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    return `${months} month${months !== 1 ? 's' : ''}`;
  };

  const handleGeneratePDF = async () => {
    if (!formData.landlordName || !formData.tenantName) {
      toast.error("Please provide landlord and tenant names");
      return;
    }
    if (!formData.propertyAddress) {
      toast.error("Please provide property address");
      return;
    }
    if (!formData.startDate || !formData.endDate) {
      toast.error("Please provide lease start and end dates");
      return;
    }
    if (!formData.monthlyRent || formData.monthlyRent <= 0) {
      toast.error("Please provide valid monthly rent amount");
      return;
    }

    try {
      setIsGenerating(true);
      await generateStandardLeasePDF(formData);
      toast.success("Lease agreement generated and downloaded successfully!");
    } catch (error) {
      console.error("Error generating lease:", error);
      toast.error("Failed to generate lease agreement");
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    toast.info("Generate PDF first, then use your browser's print function");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">Generate Lease Agreement</h1>
          <p className="text-muted-foreground">Africa – Generic Template</p>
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

      <form onSubmit={(e) => { e.preventDefault(); handleGeneratePDF(); }}>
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
                    <Label htmlFor="paymentDueDay">Payment Due Day</Label>
                    <Input id="paymentDueDay" type="number" min="1" max="28" value={formData.paymentDueDay} onChange={(e) => handleInputChange('paymentDueDay', Number(e.target.value))} />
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
                <CardTitle>10. Signature</CardTitle>
                <CardDescription>Document date</CardDescription>
              </CardHeader>
              <CardContent>
                <div>
                  <Label htmlFor="signatureDate">Signature Date</Label>
                  <Input id="signatureDate" type="date" value={formData.signatureDate} onChange={(e) => handleInputChange('signatureDate', e.target.value)} />
                </div>
              </CardContent>
            </Card>
          </div>

          <div>
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle>Generate Document</CardTitle>
                <CardDescription>Create your lease agreement</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button type="submit" className="w-full" size="lg" disabled={isGenerating}>
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Download className="h-5 w-5 mr-2" />
                      Download as PDF
                    </>
                  )}
                </Button>
                <Button type="button" variant="outline" className="w-full" onClick={handlePrint} disabled={isGenerating}>
                  <Printer className="h-5 w-5 mr-2" />
                  Print
                </Button>
                <Separator />
                <div className="text-xs text-muted-foreground space-y-2">
                  <p className="flex items-start gap-2">
                    <FileText className="h-3 w-3 mt-0.5 flex-shrink-0" />
                    <span>Professional PDF with RENTSNOVA branding</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <AlertCircle className="h-3 w-3 mt-0.5 flex-shrink-0" />
                    <span>Includes legal disclaimer and all sections</span>
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
