import { useState, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Building2,
  MapPin,
  Bed,
  Bath,
  Home,
  MoreHorizontal,
  Pencil,
  Trash2,
  Image,
  Video,
  X,
  Upload,
  DoorOpen,
  UserPlus,
  UserMinus,
  User,
  Globe,
  EyeOff,
  Loader2,
  Play,
  Tag,
  DollarSign,
  Calendar,
  Ruler,
} from "lucide-react";
import { storageService } from "@/services";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProperty, type Unit, type UnitType } from "@/context/PropertyContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTenant } from "@/context/TenantContext";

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

export function PropertyDetailPage() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { getPropertyById, getUnitsByPropertyId, addUnit, updateUnit, deleteUnit, publishUnit, unpublishUnit } = useProperty();
  const { tenants, addTenant, getTenantByUnitId, assignTenantToUnit, unassignTenant } = useTenant();

  const [isUnitDialogOpen, setIsUnitDialogOpen] = useState(false);
  const [unitFormData, setUnitFormData] = useState<UnitFormData>(initialUnitFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);

  // Tenant assignment
  const [isTenantDialogOpen, setIsTenantDialogOpen] = useState(false);
  const [assigningUnitId, setAssigningUnitId] = useState<string | null>(null);
  const [tenantFormData, setTenantFormData] = useState<TenantFormData>(initialTenantFormData);
  const [selectedTenantId, setSelectedTenantId] = useState<string>("");
  const [tenantMode, setTenantMode] = useState<"new" | "existing">("new");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>("");

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const property = propertyId ? getPropertyById(propertyId) : undefined;
  const rawUnits = propertyId ? getUnitsByPropertyId(propertyId) : [];
  const units = Array.isArray(rawUnits) ? rawUnits.filter(Boolean) : [];

  const isEditMode = editingUnitId !== null;

  // Get unassigned tenants for the dropdown
  const unassignedTenants = tenants.filter((t) => !t.unitId);

  const getUnitTypeLabel = (type: UnitType | undefined) => {
    return unitTypes.find((ut) => ut.value === type)?.label || "Unit";
  };

  if (!property) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Building2 className="h-12 w-12 text-muted-foreground/50 mb-4" />
        <h2 className="text-lg font-medium mb-2">Property not found</h2>
        <Button asChild>
          <Link to="/properties">
            <ArrowLeft className="h-4 w-4 mr-2" />
            {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
            {t("properties.backToProperties" as any)}
          </Link>
        </Button>
      </div>
    );
  }

  const handleUnitInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setUnitFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleUnitSelectChange = (name: string, value: string) => {
    setUnitFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSwitchChange = (checked: boolean) => {
    setUnitFormData((prev) => ({ ...prev, isPublished: checked }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = MAX_PHOTOS - unitFormData.photos.length;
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
        setUnitFormData((prev) => ({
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
        setUnitFormData((prev) => ({
          ...prev,
          videoUrl: url,
        }));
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

  const handleRemoveVideo = () => {
    setUnitFormData((prev) => ({
      ...prev,
      videoUrl: "",
    }));
  };

  const handleRemovePhoto = (index: number) => {
    setUnitFormData((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const handleOpenAddUnitDialog = () => {
    setEditingUnitId(null);
    setUnitFormData(initialUnitFormData);
    setIsUnitDialogOpen(true);
  };

  const handleOpenEditUnitDialog = (unit: Unit) => {
    setEditingUnitId(unit.id);
    setUnitFormData({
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
    setIsUnitDialogOpen(true);
  };

  const handleCloseUnitDialog = () => {
    setIsUnitDialogOpen(false);
    setEditingUnitId(null);
    setUnitFormData(initialUnitFormData);
  };

  const handleUnitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId) return;

    setIsSubmitting(true);

    try {
      const unitData = {
        label: unitFormData.label,
        unitType: unitFormData.unitType,
        rentAmount: Number(unitFormData.rentAmount) || 0,
        dueDay: Number(unitFormData.dueDay) || 1,
        bedrooms: Number(unitFormData.bedrooms) || 1,
        bathrooms: Number(unitFormData.bathrooms) || 1,
        squareFeet: unitFormData.squareFeet ? Number(unitFormData.squareFeet) : undefined,
        status: unitFormData.status,
        availableFrom: unitFormData.availableFrom || undefined,
        photos: unitFormData.photos,
        videoUrl: unitFormData.videoUrl || undefined,
        description: "",
        amenities: [],
        isPublished: unitFormData.isPublished,
      };

      if (isEditMode && editingUnitId) {
        await updateUnit(editingUnitId, unitData);
        // Handle publish/unpublish on edit
        if (unitData.isPublished) {
          await publishUnit(editingUnitId);
        } else {
          await unpublishUnit(editingUnitId);
        }
      } else {
        const result = await addUnit({
          ...unitData,
          propertyId,
        });
        // If published is set, publish the unit
        if (result && unitFormData.isPublished) {
          await publishUnit(result.id);
        }
      }

      handleCloseUnitDialog();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUnit = async (unitId: string) => {
    // biome-ignore lint/suspicious/noExplicitAny: dynamic translation key
    if (window.confirm(t("units.deleteConfirm" as any))) {
      await deleteUnit(unitId);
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
    if (!assigningUnitId || !propertyId) return;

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
        assignTenantToUnit(tenantId, assigningUnitId, propertyId);
        updateUnit(assigningUnitId, { status: "occupied" });
      }

      handleCloseTenantDialog();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnassignTenant = (unitId: string, tenantId: string) => {
    if (window.confirm("Are you sure you want to remove this tenant from the unit?")) {
      unassignTenant(tenantId);
      updateUnit(unitId, { status: "vacant" });
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price);
  };

  const vacantUnits = units.filter((u) => u.status === "vacant").length;
  const occupiedUnits = units.filter((u) => u.status === "occupied").length;

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <Button variant="ghost" onClick={() => navigate("/properties")} className="gap-2">
        <ArrowLeft className="h-4 w-4" />
        {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
        {t("properties.backToProperties" as any)}
      </Button>

      {/* Property Header */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Property Image */}
        <div className="relative aspect-video rounded-xl overflow-hidden bg-muted">
          {property.photos && property.photos.length > 0 ? (
            <>
              <img
                src={property.photos[0]}
                alt={property.name}
                className="w-full h-full object-cover"
              />
              {property.photos.length > 1 && (
                <div className="absolute bottom-3 right-3 bg-black/60 text-white text-sm px-3 py-1 rounded-full flex items-center gap-1">
                  <Image className="h-4 w-4" />
                  {property.photos.length} photos
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center h-full">
              <Building2 className="h-16 w-16 text-muted-foreground/30" />
            </div>
          )}
        </div>

        {/* Property Details */}
        <div className="space-y-4">
          <div>
            <h1 className="text-3xl font-bold">{property.name}</h1>
            <div className="flex items-center gap-1 text-muted-foreground mt-1">
              <MapPin className="h-4 w-4" />
              {property.neighborhood}, {property.city}, {property.state}
            </div>
          </div>

          {property.description && (
            <p className="text-muted-foreground">{property.description}</p>
          )}

          {/* Unit Summary */}
          <div className="flex items-center gap-4 pt-4 border-t">
            <div className="flex items-center gap-2">
              <Home className="h-5 w-5 text-muted-foreground" />
              <span className="font-medium">{units.length} Units</span>
            </div>
            <Badge variant="success" className="bg-green-100 text-green-800">
              {vacantUnits} Vacant
            </Badge>
            <Badge variant="secondary">
              {occupiedUnits} Occupied
            </Badge>
          </div>
        </div>
      </div>

      {/* Units Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
            <h2 className="text-2xl font-bold">{t("units.title" as any)}</h2>
            <p className="text-muted-foreground">
              {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
              {t("units.subtitle" as any)}
            </p>
          </div>
          <Dialog open={isUnitDialogOpen} onOpenChange={(open) => {
            if (!open) handleCloseUnitDialog();
            else setIsUnitDialogOpen(true);
          }}>
            <DialogTrigger asChild>
              <Button onClick={handleOpenAddUnitDialog}>
                <Plus className="h-4 w-4 mr-2" />
                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                {t("units.addUnit" as any)}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                <DialogTitle>{isEditMode ? t("units.editUnit" as any) : t("units.addUnit" as any)}</DialogTitle>
                <DialogDescription>
                  {isEditMode ? "Edit unit details" : `Add a new unit to ${property.name}. Only published units appear in public listings.`}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleUnitSubmit}>
                <div className="space-y-6 py-4">
                  {/* Section 1: Identity */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                      <Tag className="h-4 w-4" />
                      1. Identity
                    </div>

                    {/* Unit Label */}
                    <div className="space-y-2">
                      <Label htmlFor="label">Unit Label *</Label>
                      <Input
                        id="label"
                        name="label"
                        placeholder="e.g., Apt 101, Studio B, Shop 2"
                        value={unitFormData.label}
                        onChange={handleUnitInputChange}
                        required
                      />
                    </div>

                    {/* Unit Type */}
                    <div className="space-y-2">
                      <Label>Unit Type</Label>
                      <Select
                        value={unitFormData.unitType}
                        onValueChange={(value) => handleUnitSelectChange("unitType", value)}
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
                          value={unitFormData.bedrooms}
                          onValueChange={(value) => handleUnitSelectChange("bedrooms", value)}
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
                          value={unitFormData.bathrooms}
                          onValueChange={(value) => handleUnitSelectChange("bathrooms", value)}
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
                          value={unitFormData.squareFeet}
                          onChange={handleUnitInputChange}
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
                            value={unitFormData.rentAmount}
                            onChange={handleUnitInputChange}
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
                          value={unitFormData.dueDay}
                          onValueChange={(value) => handleUnitSelectChange("dueDay", value)}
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
                          value={unitFormData.status}
                          onValueChange={(value) => handleUnitSelectChange("status", value)}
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
                          value={unitFormData.availableFrom}
                          onChange={handleUnitInputChange}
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
                        disabled={isUploading || unitFormData.photos.length >= MAX_PHOTOS}
                      >
                        {isUploading && uploadProgress.includes('photo') ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            {uploadProgress}
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4 mr-2" />
                            Add Photos ({unitFormData.photos.length}/{MAX_PHOTOS})
                          </>
                        )}
                      </Button>
                      {unitFormData.photos.length > 0 && (
                        <div className="grid grid-cols-4 gap-2 mt-2">
                          {unitFormData.photos.map((photo, index) => (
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
                      {unitFormData.videoUrl ? (
                        <div className="relative">
                          {/* biome-ignore lint/a11y/useMediaCaption: user uploaded video */}
                          <video
                            src={unitFormData.videoUrl}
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
                        checked={unitFormData.isPublished}
                        onCheckedChange={handleSwitchChange}
                      />
                    </div>
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCloseUnitDialog}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        {isEditMode ? "Updating..." : "Creating..."}
                      </>
                    ) : (
                      isEditMode ? "Update Unit" : "Create Unit"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Tenant Assignment Dialog */}
        <Dialog open={isTenantDialogOpen} onOpenChange={(open) => {
          if (!open) handleCloseTenantDialog();
        }}>
          <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
              {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
              <DialogTitle>{t("units.assignTenant" as any)}</DialogTitle>
              <DialogDescription>
                Assign a tenant to this unit
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAssignTenant}>
              <div className="grid gap-4 py-4">
                {/* Toggle between new and existing tenant */}
                {unassignedTenants.length > 0 && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={tenantMode === "existing" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setTenantMode("existing")}
                      className="flex-1"
                    >
                      Existing Tenant
                    </Button>
                    <Button
                      type="button"
                      variant={tenantMode === "new" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setTenantMode("new")}
                      className="flex-1"
                    >
                      New Tenant
                    </Button>
                  </div>
                )}

                {tenantMode === "existing" && unassignedTenants.length > 0 ? (
                  <div className="space-y-2">
                    <Label>Select Tenant</Label>
                    <Select
                      value={selectedTenantId}
                      onValueChange={setSelectedTenantId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a tenant" />
                      </SelectTrigger>
                      <SelectContent>
                        {unassignedTenants.map((tenant) => (
                          <SelectItem key={tenant.id} value={tenant.id}>
                            {tenant.fullName} ({tenant.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Full Name</Label>
                      <Input
                        id="fullName"
                        name="fullName"
                        placeholder="John Doe"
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
                        placeholder="john@example.com"
                        value={tenantFormData.email}
                        onChange={handleTenantInputChange}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input
                        id="phone"
                        name="phone"
                        placeholder="+237 6XX XXX XXX"
                        value={tenantFormData.phone}
                        onChange={handleTenantInputChange}
                        required
                      />
                    </div>
                  </>
                )}
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseTenantDialog}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting || (tenantMode === "existing" && !selectedTenantId)}>
                  {isSubmitting ? "Assigning..." : "Assign Tenant"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Units Grid */}
        {units.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <DoorOpen className="h-12 w-12 text-muted-foreground/50 mb-4" />
              {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
              <h3 className="text-lg font-medium mb-2">{t("units.title" as any)}</h3>
              <p className="text-muted-foreground text-center mb-4 max-w-sm">
                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                {t("units.noUnits" as any)}
              </p>
              <Button onClick={handleOpenAddUnitDialog}>
                <Plus className="h-4 w-4 mr-2" />
                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                {t("units.addUnit" as any)}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {units.map((unit) => {
              const tenant = getTenantByUnitId(unit.id);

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
                      {/* Photo/Video count badges */}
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
                      {/* Video play button overlay */}
                      {unit.videoUrl && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="bg-primary/90 rounded-full p-3 shadow-lg">
                            <Play className="h-6 w-6 text-white fill-white" />
                          </div>
                        </div>
                      )}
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
                        <div className="flex items-center gap-1 mt-1">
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
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="h-8 px-2 gap-1">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="text-xs">Actions</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleOpenEditUnitDialog(unit)}>
                            <Pencil className="h-4 w-4 mr-2" />
                            {t("common.edit")}
                          </DropdownMenuItem>
                          {/* Publish/Unpublish */}
                          {unit.isPublished ? (
                            <DropdownMenuItem onClick={() => unpublishUnit(unit.id)}>
                              <EyeOff className="h-4 w-4 mr-2" />
                              Unpublish
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => publishUnit(unit.id)} className="text-green-600">
                              <Globe className="h-4 w-4 mr-2" />
                              Publish to Listings
                            </DropdownMenuItem>
                          )}
                          {unit.status === "vacant" ? (
                            <DropdownMenuItem onClick={() => handleOpenTenantDialog(unit.id)}>
                              <UserPlus className="h-4 w-4 mr-2" />
                              {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                              {t("units.assignTenant" as any)}
                            </DropdownMenuItem>
                          ) : tenant ? (
                            <DropdownMenuItem onClick={() => handleUnassignTenant(unit.id, tenant.id)}>
                              <UserMinus className="h-4 w-4 mr-2" />
                              Remove Tenant
                            </DropdownMenuItem>
                          ) : (
                            <>
                              <DropdownMenuItem onClick={() => updateUnit(unit.id, { status: "vacant" })} className="text-green-600">
                                <Home className="h-4 w-4 mr-2" />
                                Mark as Vacant
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleOpenTenantDialog(unit.id)}>
                                <UserPlus className="h-4 w-4 mr-2" />
                                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                                {t("units.assignTenant" as any)}
                              </DropdownMenuItem>
                            </>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleDeleteUnit(unit.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            {t("common.delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-xl font-bold text-primary mb-2">
                      {formatPrice(unit.rentAmount)} XAF
                      <span className="text-sm font-normal text-muted-foreground">/month</span>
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
                    {tenant && (
                      <div className="mt-3 pt-3 border-t">
                        <div className="flex items-center gap-2 text-sm">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="font-medium">{tenant.fullName}</div>
                            <div className="text-xs text-muted-foreground">{tenant.email}</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
