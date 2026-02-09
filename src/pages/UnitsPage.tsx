import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  DoorOpen,
  MapPin,
  Building2,
  Bed,
  Bath,
  Plus,
  Upload,
  X,
  Image,
  MoreHorizontal,
  UserPlus,
  UserMinus,
  User,
  Globe,
  EyeOff,
  Video,
  Loader2,
  Home,
  Tag,
  DollarSign,
  Calendar,
  Ruler,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProperty, type UnitType } from "@/context/PropertyContext";
import { useTenant } from "@/context/TenantContext";
import { useLanguage } from "@/context/LanguageContext";
import { storageService } from "@/services";

// Unit type options
const unitTypes: { value: UnitType; label: string }[] = [
  { value: "studio", label: "Studio" },
  { value: "apartment", label: "Apartment" },
  { value: "house", label: "House" },
  { value: "duplex", label: "Duplex" },
  { value: "compound", label: "Compound" },
  { value: "warehouse", label: "Warehouse" },
  { value: "other", label: "Other" },
];

interface UnitFormData {
  // Identity
  propertyId: string;
  label: string;
  unitType: UnitType;
  // Size & Features
  bedrooms: string;
  bathrooms: string;
  squareFeet: string;
  // Pricing
  rentAmount: string;
  dueDay: string;
  // Availability
  status: "vacant" | "occupied" | "maintenance";
  availableFrom: string;
  // Media
  photos: string[];
  videoUrl: string;
  // Publishing
  isPublished: boolean;
}

const initialUnitFormData: UnitFormData = {
  propertyId: "",
  label: "",
  unitType: "apartment",
  bedrooms: "1",
  bathrooms: "1",
  squareFeet: "",
  rentAmount: "",
  dueDay: "1",
  status: "vacant",
  availableFrom: "",
  photos: [],
  videoUrl: "",
  isPublished: false,
};

interface TenantFormData {
  fullName: string;
  email: string;
  phone: string;
}

const initialTenantFormData: TenantFormData = {
  fullName: "",
  email: "",
  phone: "",
};

const MAX_PHOTOS = 10;
const MAX_PHOTO_SIZE = 2 * 1024 * 1024; // 2MB
const MAX_VIDEO_SIZE = 30 * 1024 * 1024; // 30MB

export function UnitsPage() {
  const { properties, units, isLoading, error, addUnit, updateUnit, deleteUnit, publishUnit, unpublishUnit } = useProperty();
  const {
    tenants,
    addTenant,
    getTenantByUnitId,
    assignTenantToUnit,
    unassignTenant,
  } = useTenant();
  const { t } = useLanguage();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState<UnitFormData>(initialUnitFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>("");
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // Tenant assignment state
  const [isTenantDialogOpen, setIsTenantDialogOpen] = useState(false);
  const [assigningUnitId, setAssigningUnitId] = useState<string | null>(null);
  const [tenantFormData, setTenantFormData] = useState<TenantFormData>(initialTenantFormData);
  const [selectedTenantId, setSelectedTenantId] = useState<string>("");
  const [tenantMode, setTenantMode] = useState<"new" | "existing">("new");

  // Edit mode check
  const isEditMode = editingUnitId !== null;

  // Safe access with defaults
  const safeProperties = Array.isArray(properties) ? properties.filter(Boolean) : [];
  const safeUnits = Array.isArray(units) ? units.filter(Boolean) : [];
  const safeTenants = Array.isArray(tenants) ? tenants.filter(Boolean) : [];

  // Get unassigned tenants for the dropdown
  const unassignedTenants = safeTenants.filter((t) => !t.unitId);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price);
  };

  const getPropertyName = (propertyId: string) => {
    const property = safeProperties.find((p) => p?.id === propertyId);
    return property?.name || "Unknown Property";
  };

  const getPropertyCity = (propertyId: string) => {
    const property = safeProperties.find((p) => p?.id === propertyId);
    return property?.city || "";
  };

  const getUnitTypeLabel = (type: UnitType | undefined) => {
    return unitTypes.find((ut) => ut.value === type)?.label || "Unit";
  };

  const vacantUnits = safeUnits.filter((u) => u?.status === "vacant").length;
  const occupiedUnits = safeUnits.filter((u) => u?.status === "occupied").length;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSwitchChange = (checked: boolean) => {
    setFormData((prev) => ({ ...prev, isPublished: checked }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = MAX_PHOTOS - formData.photos.length;
    if (remainingSlots <= 0) {
      alert(`Maximum ${MAX_PHOTOS} photos allowed per unit`);
      return;
    }

    setIsUploading(true);
    setUploadProgress(`Uploading ${Math.min(files.length, remainingSlots)} photo${files.length > 1 ? 's' : ''}...`);

    const validFiles: File[] = [];
    for (const file of Array.from(files).slice(0, remainingSlots)) {
      if (file.size > MAX_PHOTO_SIZE) {
        alert(`Photo "${file.name}" must be less than 2MB`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) {
      setIsUploading(false);
      setUploadProgress("");
      return;
    }

    try {
      const { urls, errors } = await storageService.uploadImages(validFiles, 'units');
      if (errors.length > 0) {
        console.error('Some photos failed to upload:', errors);
      }
      if (urls.length > 0) {
        setFormData((prev) => ({
          ...prev,
          photos: [...prev.photos, ...urls],
        }));
      }
    } catch (err) {
      console.error('Photo upload error:', err);
      alert('Failed to upload photos. Please try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress("");
      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_VIDEO_SIZE) {
      alert("Video must be less than 30MB");
      return;
    }

    setIsUploading(true);
    setUploadProgress("Uploading video...");

    try {
      const { url, error } = await storageService.uploadVideo(file, 'unit-videos');
      if (error) {
        console.error('Video upload error:', error);
        alert('Failed to upload video. Please try again.');
        return;
      }
      if (url) {
        setFormData((prev) => ({ ...prev, videoUrl: url }));
      }
    } catch (err) {
      console.error('Video upload error:', err);
      alert('Failed to upload video. Please try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress("");
      if (videoInputRef.current) {
        videoInputRef.current.value = "";
      }
    }
  };

  const handleRemovePhoto = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const handleRemoveVideo = () => {
    setFormData((prev) => ({ ...prev, videoUrl: "" }));
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingUnitId(null);
    setFormData(initialUnitFormData);
  };

  const handleOpenEditDialog = (unit: {
    id: string;
    propertyId: string;
    label: string;
    unitType?: UnitType;
    bedrooms: number;
    bathrooms: number;
    squareFeet?: number;
    rentAmount: number;
    dueDay: number;
    status: "vacant" | "occupied" | "maintenance";
    availableFrom?: string;
    photos: string[];
    videoUrl?: string;
    isPublished: boolean;
  }) => {
    setEditingUnitId(unit.id);
    setFormData({
      propertyId: unit.propertyId,
      label: unit.label,
      unitType: unit.unitType || "apartment",
      bedrooms: unit.bedrooms.toString(),
      bathrooms: unit.bathrooms.toString(),
      squareFeet: unit.squareFeet?.toString() || "",
      rentAmount: unit.rentAmount.toString(),
      dueDay: unit.dueDay.toString(),
      status: unit.status,
      availableFrom: unit.availableFrom || "",
      photos: unit.photos || [],
      videoUrl: unit.videoUrl || "",
      isPublished: unit.isPublished,
    });
    setIsDialogOpen(true);
  };

  const handleDeleteUnit = async () => {
    if (!editingUnitId) return;

    if (window.confirm("Are you sure you want to delete this unit? This action cannot be undone.")) {
      try {
        await deleteUnit(editingUnitId);
        handleCloseDialog();
      } catch (err) {
        console.error("Error deleting unit:", err);
        alert("Failed to delete unit. Please try again.");
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.propertyId) {
      alert("Please select a property");
      return;
    }

    setIsSubmitting(true);

    try {
      if (isEditMode && editingUnitId) {
        // Update existing unit
        await updateUnit(editingUnitId, {
          propertyId: formData.propertyId,
          label: formData.label,
          unitType: formData.unitType,
          rentAmount: Number(formData.rentAmount) || 0,
          dueDay: Number(formData.dueDay) || 1,
          bedrooms: Number(formData.bedrooms) || 1,
          bathrooms: Number(formData.bathrooms) || 1,
          squareFeet: formData.squareFeet ? Number(formData.squareFeet) : undefined,
          status: formData.status,
          availableFrom: formData.availableFrom || undefined,
          photos: formData.photos,
          videoUrl: formData.videoUrl || undefined,
        });

        // Handle publish/unpublish
        if (formData.isPublished) {
          await publishUnit(editingUnitId);
        } else {
          await unpublishUnit(editingUnitId);
        }

        handleCloseDialog();
      } else {
        // Create new unit
        const result = await addUnit({
          propertyId: formData.propertyId,
          label: formData.label,
          unitType: formData.unitType,
          rentAmount: Number(formData.rentAmount) || 0,
          dueDay: Number(formData.dueDay) || 1,
          bedrooms: Number(formData.bedrooms) || 1,
          bathrooms: Number(formData.bathrooms) || 1,
          squareFeet: formData.squareFeet ? Number(formData.squareFeet) : undefined,
          status: formData.status,
          availableFrom: formData.availableFrom || undefined,
          photos: formData.photos,
          videoUrl: formData.videoUrl || undefined,
          description: "",
          amenities: [],
          isPublished: formData.isPublished,
        });

        if (result) {
          // If published is set, publish the unit
          if (formData.isPublished && result.id) {
            await publishUnit(result.id);
          }
          handleCloseDialog();
        } else {
          alert("Failed to create unit. Please check your inputs and try again.");
        }
      }
    } catch (err) {
      console.error("Error saving unit:", err);
      alert("Failed to save unit. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Tenant assignment handlers
  const handleOpenTenantDialog = (unitId: string) => {
    setAssigningUnitId(unitId);
    setTenantFormData(initialTenantFormData);
    setSelectedTenantId("");
    setTenantMode(unassignedTenants.length > 0 ? "existing" : "new");
    setIsTenantDialogOpen(true);
  };

  const handleCloseTenantDialog = () => {
    setIsTenantDialogOpen(false);
    setAssigningUnitId(null);
    setTenantFormData(initialTenantFormData);
    setSelectedTenantId("");
  };

  const handleTenantInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setTenantFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAssignTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningUnitId) return;

    const unit = safeUnits.find((u) => u.id === assigningUnitId);
    if (!unit) return;

    setIsSubmitting(true);

    try {
      let tenantId = selectedTenantId;

      if (tenantMode === "new") {
        const newTenant = addTenant({
          fullName: tenantFormData.fullName,
          email: tenantFormData.email,
          phone: tenantFormData.phone,
        });
        tenantId = newTenant.id;
      }

      if (tenantId) {
        assignTenantToUnit(tenantId, assigningUnitId, unit.propertyId);
        await updateUnit(assigningUnitId, { status: "occupied" });
      }

      handleCloseTenantDialog();
    } catch (err) {
      console.error("Error assigning tenant:", err);
      alert("Failed to assign tenant. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnassignTenant = async (unitId: string, tenantId: string) => {
    if (window.confirm("Are you sure you want to remove this tenant from the unit?")) {
      try {
        unassignTenant(tenantId);
        await updateUnit(unitId, { status: "vacant" });
      } catch (err) {
        console.error("Error unassigning tenant:", err);
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <p className="text-destructive mb-4">{error}</p>
        <Button onClick={() => window.location.reload()}>Reload Page</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
          <h1 className="text-3xl font-bold tracking-tight">{t("units.title" as any)}</h1>
          <p className="text-muted-foreground">
            {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
            {t("units.subtitle" as any)}
          </p>
        </div>

        {/* Add/Edit Unit Button with Dialog */}
        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            if (!open) handleCloseDialog();
            else setIsDialogOpen(true);
          }}
        >
          <DialogTrigger asChild>
            <Button disabled={safeProperties.length === 0}>
              <Plus className="h-4 w-4 mr-2" />
              {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
              {t("units.addUnit" as any)}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                {isEditMode ? "Edit Unit" : t("units.addUnit" as any)}
              </DialogTitle>
              <DialogDescription>
                {isEditMode
                  ? "Edit the details of this unit. Only published units appear in public listings."
                  : "Add a new unit to one of your properties. Only published units appear in public listings."}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-6 py-4">
                {/* Section 1: Identity */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <Tag className="h-4 w-4" />
                    1. Identity
                  </div>

                  {/* Property Selection */}
                  <div className="space-y-2">
                    <Label>Property *</Label>
                    <Select
                      value={formData.propertyId}
                      onValueChange={(value) => handleSelectChange("propertyId", value)}
                      disabled={isEditMode}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a property" />
                      </SelectTrigger>
                      <SelectContent>
                        {safeProperties.map((property) => (
                          <SelectItem key={property.id} value={property.id}>
                            <span className="flex items-center gap-2">
                              <Building2 className="h-4 w-4 text-muted-foreground" />
                              {property.name} - {property.city}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Unit Label */}
                  <div className="space-y-2">
                    <Label htmlFor="label">Unit Label *</Label>
                    <Input
                      id="label"
                      name="label"
                      placeholder="e.g., Apt 101, Studio B, Shop 2"
                      value={formData.label}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Unit Type */}
                  <div className="space-y-2">
                    <Label>Unit Type</Label>
                    <Select
                      value={formData.unitType}
                      onValueChange={(value) => handleSelectChange("unitType", value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {unitTypes.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Section 2: Size & Features */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <Ruler className="h-4 w-4" />
                    2. Size & Features
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Bed className="h-4 w-4" />
                        Bedrooms
                      </Label>
                      <Select
                        value={formData.bedrooms}
                        onValueChange={(value) => handleSelectChange("bedrooms", value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 1, 2, 3, 4, 5, 6].map((num) => (
                            <SelectItem key={num} value={num.toString()}>
                              {num}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Bath className="h-4 w-4" />
                        Bathrooms
                      </Label>
                      <Select
                        value={formData.bathrooms}
                        onValueChange={(value) => handleSelectChange("bathrooms", value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4, 5].map((num) => (
                            <SelectItem key={num} value={num.toString()}>
                              {num}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="squareFeet">Living Area (m²)</Label>
                      <Input
                        id="squareFeet"
                        name="squareFeet"
                        type="number"
                        placeholder="Optional"
                        value={formData.squareFeet}
                        onChange={handleInputChange}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Pricing */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <DollarSign className="h-4 w-4" />
                    3. Pricing
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="rentAmount">Monthly Rent (XAF) *</Label>
                      <div className="relative">
                        <Input
                          id="rentAmount"
                          name="rentAmount"
                          type="number"
                          placeholder="e.g., 150000"
                          value={formData.rentAmount}
                          onChange={handleInputChange}
                          className="pr-16"
                          required
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                          XAF
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Due Day (1-28)</Label>
                      <Select
                        value={formData.dueDay}
                        onValueChange={(value) => handleSelectChange("dueDay", value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                            <SelectItem key={day} value={day.toString()}>
                              Day {day}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Section 4: Availability */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <Calendar className="h-4 w-4" />
                    4. Availability
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Status</Label>
                      <Select
                        value={formData.status}
                        onValueChange={(value) => handleSelectChange("status", value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="vacant">Vacant</SelectItem>
                          <SelectItem value="occupied">Occupied</SelectItem>
                          <SelectItem value="maintenance">Under Maintenance</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="availableFrom">Available From</Label>
                      <Input
                        id="availableFrom"
                        name="availableFrom"
                        type="date"
                        value={formData.availableFrom}
                        onChange={handleInputChange}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 5: Media */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <Image className="h-4 w-4" />
                    5. Media
                  </div>

                  {/* Photos */}
                  <div className="space-y-2">
                    <Label>Photos (Unit Interior)</Label>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoUpload}
                      className="hidden"
                      disabled={isUploading}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => photoInputRef.current?.click()}
                      className="w-full"
                      disabled={isUploading || formData.photos.length >= MAX_PHOTOS}
                    >
                      {isUploading && uploadProgress.includes('photo') ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          {uploadProgress}
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          Add Photos ({formData.photos.length}/{MAX_PHOTOS})
                        </>
                      )}
                    </Button>
                    {formData.photos.length > 0 && (
                      <div className="grid grid-cols-4 gap-2 mt-2">
                        {formData.photos.map((photo, index) => (
                          <div key={photo} className="relative group">
                            <img
                              src={photo}
                              alt={`Photo ${index + 1}`}
                              className="w-full h-16 object-cover rounded-lg border"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(index)}
                              className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">Max 2MB per photo</p>
                  </div>

                  {/* Video */}
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <Video className="h-4 w-4" />
                      Video Walkthrough
                    </Label>
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/*"
                      onChange={handleVideoUpload}
                      className="hidden"
                      disabled={isUploading}
                    />
                    {formData.videoUrl ? (
                      <div className="relative">
                        {/* biome-ignore lint/a11y/useMediaCaption: user uploaded video */}
                        <video
                          src={formData.videoUrl}
                          className="w-full h-32 object-cover rounded-lg border"
                          controls
                        />
                        <button
                          type="button"
                          onClick={handleRemoveVideo}
                          className="absolute top-2 right-2 bg-destructive text-destructive-foreground rounded-full p-1"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => videoInputRef.current?.click()}
                        className="w-full"
                        disabled={isUploading}
                      >
                        {isUploading && uploadProgress.includes('video') ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            {uploadProgress}
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4 mr-2" />
                            Upload Video
                          </>
                        )}
                      </Button>
                    )}
                    <p className="text-xs text-muted-foreground">Max 30MB. MP4, WebM, MOV</p>
                  </div>
                </div>

                {/* Section 6: Publishing */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <Globe className="h-4 w-4" />
                    6. Publishing
                  </div>

                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <Label htmlFor="publish-toggle" className="text-base">Publish Unit</Label>
                      <p className="text-sm text-muted-foreground">
                        Only published units appear in public listings.
                      </p>
                    </div>
                    <Switch
                      id="publish-toggle"
                      checked={formData.isPublished}
                      onCheckedChange={handleSwitchChange}
                    />
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleCloseDialog}>
                  {t("common.cancel")}
                </Button>
                {isEditMode && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleDeleteUnit}
                    disabled={isSubmitting}
                  >
                    Delete
                  </Button>
                )}
                <Button type="submit" disabled={isSubmitting || !formData.propertyId}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {isEditMode ? "Saving..." : "Creating..."}
                    </>
                  ) : (
                    isEditMode ? "Save Changes" : "Create Unit"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
              {t("dashboard.totalUnits" as any)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{safeUnits.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
              {t("dashboard.vacantUnits" as any)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{vacantUnits}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
              {t("dashboard.occupiedUnits" as any)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{occupiedUnits}</div>
          </CardContent>
        </Card>
      </div>

      {safeUnits.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <DoorOpen className="h-12 w-12 text-muted-foreground/50 mb-4" />
            {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
            <h3 className="text-lg font-medium mb-2">{t("units.title" as any)}</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-sm">
              {safeProperties.length === 0
                ? "Create a property first, then add units to it."
                : 'No units yet. Click "Add Unit" above to create one.'}
            </p>
            {safeProperties.length === 0 ? (
              <Button asChild>
                <Link to="/properties">
                  <Building2 className="h-4 w-4 mr-2" />
                  {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                  {t("properties.addProperty" as any)}
                </Link>
              </Button>
            ) : (
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                {t("units.addUnit" as any)}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {safeUnits.map((unit) => {
            if (!unit) return null;
            const assignedTenant = getTenantByUnitId(unit.id);

            return (
              <Card key={unit.id} className="group hover:shadow-lg transition-shadow">
                {/* Unit Image */}
                {unit.photos && unit.photos.length > 0 ? (
                  <div className="relative aspect-video overflow-hidden rounded-t-lg">
                    <img
                      src={unit.photos[0]}
                      alt={unit.label}
                      className="w-full h-full object-cover"
                    />
                    {/* Media badges */}
                    <div className="absolute bottom-2 left-2 flex gap-1">
                      {unit.photos.length > 1 && (
                        <div className="bg-black/60 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
                          <Image className="h-3 w-3" />
                          {unit.photos.length}
                        </div>
                      )}
                      {unit.videoUrl && (
                        <div className="bg-black/60 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
                          <Video className="h-3 w-3" />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="aspect-video bg-muted flex items-center justify-center rounded-t-lg">
                    <DoorOpen className="h-10 w-10 text-muted-foreground/30" />
                  </div>
                )}

                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">{unit.label}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {getUnitTypeLabel(unit.unitType)}
                      </p>
                      <Link
                        to={`/properties/${unit.propertyId}`}
                        className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 mt-1"
                      >
                        <Building2 className="h-3 w-3" />
                        {getPropertyName(unit.propertyId)}
                      </Link>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                        <MapPin className="h-3 w-3" />
                        {getPropertyCity(unit.propertyId)}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {unit.isPublished && (
                        <Badge className="bg-blue-100 text-blue-800">
                          <Globe className="h-3 w-3 mr-1" />
                          Live
                        </Badge>
                      )}
                      <Badge
                        variant={unit.status === "vacant" ? "success" : unit.status === "maintenance" ? "warning" : "secondary"}
                        className={
                          unit.status === "vacant" ? "bg-green-100 text-green-800" :
                          unit.status === "maintenance" ? "bg-yellow-100 text-yellow-800" : ""
                        }
                      >
                        {unit.status === "vacant" ? "Vacant" :
                         unit.status === "maintenance" ? "Maintenance" : "Occupied"}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold text-primary mb-2">
                    {formatPrice(unit.rentAmount)} XAF
                    <span className="text-sm font-normal text-muted-foreground">
                      /month
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Bed className="h-4 w-4" />
                      {unit.bedrooms} BR
                    </div>
                    <div className="flex items-center gap-1">
                      <Bath className="h-4 w-4" />
                      {unit.bathrooms} BA
                    </div>
                    {unit.squareFeet && (
                      <div className="flex items-center gap-1">
                        <Ruler className="h-4 w-4" />
                        {unit.squareFeet} m²
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Due: Day {unit.dueDay}
                    {unit.availableFrom && ` | Available: ${new Date(unit.availableFrom).toLocaleDateString()}`}
                  </div>
                  {assignedTenant && (
                    <div className="mt-2 text-sm text-muted-foreground flex items-center gap-2">
                      <User className="h-4 w-4" />
                      <span>
                        Tenant: <span className="font-medium">{assignedTenant.fullName}</span>
                      </span>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="mt-4 pt-3 border-t space-y-2">
                    {unit.isPublished ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => unpublishUnit(unit.id)}
                      >
                        <EyeOff className="h-4 w-4 mr-2" />
                        Unpublish from Listings
                      </Button>
                    ) : (
                      <Button
                        variant="default"
                        size="sm"
                        className="w-full bg-green-600 hover:bg-green-700"
                        onClick={() => publishUnit(unit.id)}
                      >
                        <Globe className="h-4 w-4 mr-2" />
                        Publish to Listings
                      </Button>
                    )}

                    {unit.status === "vacant" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => handleOpenTenantDialog(unit.id)}
                      >
                        <UserPlus className="h-4 w-4 mr-2" />
                        Assign Tenant
                      </Button>
                    ) : assignedTenant ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-destructive hover:text-destructive"
                        onClick={() => handleUnassignTenant(unit.id, assignedTenant.id)}
                      >
                        <UserMinus className="h-4 w-4 mr-2" />
                        Remove Tenant
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="default"
                          size="sm"
                          className="w-full bg-green-600 hover:bg-green-700"
                          onClick={() => updateUnit(unit.id, { status: "vacant" })}
                        >
                          <Home className="h-4 w-4 mr-2" />
                          Mark as Vacant
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => handleOpenTenantDialog(unit.id)}
                        >
                          <UserPlus className="h-4 w-4 mr-2" />
                          Assign Tenant
                        </Button>
                      </>
                    )}

                    {/* Edit Button */}
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => handleOpenEditDialog(unit)}
                    >
                      <MoreHorizontal className="h-4 w-4 mr-2" />
                      Edit Unit
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Tenant Assignment Dialog */}
      <Dialog open={isTenantDialogOpen} onOpenChange={(open) => !open && handleCloseTenantDialog()}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>
              {tenantMode === "existing" ? "Assign Existing Tenant" : "Add & Assign Tenant"}
            </DialogTitle>
            <DialogDescription>
              {tenantMode === "existing"
                ? "Select a tenant to assign to this unit."
                : "Add a new tenant and assign to this unit."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignTenant}>
            <div className="grid gap-4 py-2">
              {unassignedTenants.length > 0 && (
                <div className="flex gap-2 mb-2">
                  <Button
                    type="button"
                    variant={tenantMode === "existing" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setTenantMode("existing")}
                  >
                    Existing Tenant
                  </Button>
                  <Button
                    type="button"
                    variant={tenantMode === "new" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setTenantMode("new")}
                  >
                    New Tenant
                  </Button>
                </div>
              )}
              {tenantMode === "existing" ? (
                <div className="space-y-2">
                  <Label>Select Tenant *</Label>
                  <Select
                    value={selectedTenantId}
                    onValueChange={setSelectedTenantId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose tenant" />
                    </SelectTrigger>
                    <SelectContent>
                      {unassignedTenants.map((tenant) => (
                        <SelectItem key={tenant.id} value={tenant.id}>
                          {tenant.fullName} ({tenant.email || tenant.phone})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name *</Label>
                    <Input
                      id="fullName"
                      name="fullName"
                      value={tenantFormData.fullName}
                      onChange={handleTenantInputChange}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      value={tenantFormData.email}
                      onChange={handleTenantInputChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      value={tenantFormData.phone}
                      onChange={handleTenantInputChange}
                    />
                  </div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseTenantDialog}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  isSubmitting ||
                  (tenantMode === "existing" && !selectedTenantId) ||
                  (tenantMode === "new" && !tenantFormData.fullName)
                }
              >
                {isSubmitting ? "Assigning..." : "Assign Tenant"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
