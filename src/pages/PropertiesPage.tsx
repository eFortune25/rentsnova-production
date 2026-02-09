import { useState, useRef, useMemo } from "react";
import { Plus, Building2, MapPin, MoreHorizontal, Pencil, Trash2, X, Upload, Loader2, Home, Landmark, Store, TreePine, Coins, Lock } from "lucide-react";
import { storageService } from "@/services";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import { useProperty, type Property, type PropertyType } from "@/context/PropertyContext";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useNavigate } from "react-router-dom";
import { getAllCountries, getCurrencyFromCountryCode, getCurrency, type Country } from "@/lib/currency";

// Property type options with icons
const propertyTypes: { value: PropertyType; label: string; icon: React.ReactNode }[] = [
  { value: "building", label: "Building", icon: <Building2 className="h-4 w-4" /> },
  { value: "compound", label: "Compound", icon: <Home className="h-4 w-4" /> },
  { value: "house", label: "House", icon: <Home className="h-4 w-4" /> },
  { value: "duplex", label: "Duplex", icon: <Home className="h-4 w-4" /> },
  { value: "apartment", label: "Apartment", icon: <Building2 className="h-4 w-4" /> },
  { value: "commercial", label: "Commercial", icon: <Store className="h-4 w-4" /> },
  { value: "land", label: "Land", icon: <TreePine className="h-4 w-4" /> },
];

interface PropertyFormData {
  // Identity
  name: string;
  propertyType: PropertyType;
  unitCount: string;
  // Location
  countryCode: string; // ISO 3166-1 alpha-2
  city: string;
  state: string;
  neighborhood: string;
  // Currency
  currency: string; // ISO 4217
  // Description (internal)
  description: string;
  // Media
  photos: string[];
}

const initialFormData: PropertyFormData = {
  name: "",
  propertyType: "building",
  unitCount: "1",
  countryCode: "CM", // Cameroon
  city: "",
  state: "",
  neighborhood: "",
  currency: "XAF", // Central African CFA Franc
  description: "",
  photos: [],
};

export function PropertiesPage() {
  const { properties, addProperty, updateProperty, deleteProperty, getUnitsByPropertyId, isLoading, error } = useProperty();
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  // Get all supported countries
  const countries = useMemo(() => getAllCountries(), []);

  // Safe access with defaults
  const safeProperties = Array.isArray(properties) ? properties : [];

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState<PropertyFormData>(initialFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingPropertyId, setEditingPropertyId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>("");

  const photoInputRef = useRef<HTMLInputElement>(null);

  const isEditMode = editingPropertyId !== null;

  // Check if property has units (currency becomes locked after first unit)
  const editingPropertyHasUnits = useMemo(() => {
    if (!editingPropertyId) return false;
    const units = getUnitsByPropertyId(editingPropertyId);
    return units.length > 0;
  }, [editingPropertyId, getUnitsByPropertyId]);

  // Get current currency info
  const currentCurrency = useMemo(() => getCurrency(formData.currency), [formData.currency]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };

      // Auto-set currency when country changes (only if currency is not locked)
      if (name === "countryCode" && !editingPropertyHasUnits) {
        const currencyCode = getCurrencyFromCountryCode(value);
        updated.currency = currencyCode;
      }

      return updated;
    });
  };

  const MAX_PHOTOS = 10;
  const MAX_PHOTO_SIZE = 2 * 1024 * 1024; // 2MB per photo
  const MAX_TOTAL_SIZE = 20 * 1024 * 1024; // 20MB total

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // Check max photo count
    const remainingSlots = MAX_PHOTOS - formData.photos.length;
    if (remainingSlots <= 0) {
      alert(`Maximum ${MAX_PHOTOS} photos allowed per property`);
      return;
    }

    setIsUploading(true);
    setUploadProgress(`Uploading ${Math.min(files.length, remainingSlots)} photo${files.length > 1 ? 's' : ''}...`);

    const validFiles: File[] = [];
    let totalSize = 0;

    for (const file of Array.from(files).slice(0, remainingSlots)) {
      if (file.size > MAX_PHOTO_SIZE) {
        alert(`Photo "${file.name}" must be less than 2MB`);
        continue;
      }
      totalSize += file.size;
      if (totalSize > MAX_TOTAL_SIZE) {
        alert("Total photo size would exceed 20MB limit");
        break;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) {
      setIsUploading(false);
      setUploadProgress("");
      return;
    }

    try {
      const { urls, errors } = await storageService.uploadImages(validFiles, 'properties');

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

  const handleRemovePhoto = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const handleOpenAddDialog = () => {
    setEditingPropertyId(null);
    setFormData(initialFormData);
    setIsDialogOpen(true);
  };

  const handleOpenEditDialog = (property: Property) => {
    setEditingPropertyId(property.id);
    setFormData({
      name: property.name,
      propertyType: property.propertyType || "building",
      unitCount: (property.unitCount || 1).toString(),
      countryCode: property.countryCode || "CM",
      city: property.city,
      state: property.state,
      neighborhood: property.neighborhood || "",
      currency: property.currency || getCurrencyFromCountryCode(property.countryCode || "CM"),
      description: property.description || "",
      photos: property.photos || [],
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingPropertyId(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      alert("You must be logged in to add a property");
      return;
    }

    setIsSubmitting(true);

    try {
      // Get country name from country code for backwards compatibility
      const countryInfo = countries.find(c => c.code === formData.countryCode);
      const countryName = countryInfo?.name || formData.countryCode;

      const propertyData = {
        name: formData.name,
        propertyType: formData.propertyType,
        unitCount: Number(formData.unitCount) || 1,
        country: countryName, // Keep country name for display
        countryCode: formData.countryCode,
        city: formData.city,
        state: formData.state,
        neighborhood: formData.neighborhood,
        currency: formData.currency,
        address: "", // Optional, kept for backwards compatibility
        zip: "",
        description: formData.description,
        photos: formData.photos,
      };

      if (isEditMode && editingPropertyId) {
        await updateProperty(editingPropertyId, propertyData);
        handleCloseDialog();
      } else {
        const result = await addProperty({
          ...propertyData,
          ownerId: user.id,
        });

        if (result) {
          handleCloseDialog();
        }
      }
    } catch (error) {
      console.error("Error saving property:", error);
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
      alert(`Failed to save property: ${errorMessage}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (propertyId: string) => {
    if (window.confirm("Are you sure you want to delete this property? This action cannot be undone.")) {
      deleteProperty(propertyId);
    }
  };

  const handleViewProperty = (propertyId: string) => {
    navigate(`/properties/${propertyId}`);
  };

  const getPropertyTypeLabel = (type: PropertyType) => {
    return propertyTypes.find(pt => pt.value === type)?.label || type;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Properties</h1>
          <p className="text-muted-foreground">
            Manage your properties (buildings, compounds, houses)
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          if (!open) handleCloseDialog();
          else setIsDialogOpen(true);
        }}>
          <DialogTrigger asChild>
            <Button onClick={handleOpenAddDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Add Property
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{isEditMode ? "Edit Property" : "Add New Property"}</DialogTitle>
              <DialogDescription>
                Properties are internal containers for your units. Units are what get published to tenants.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-6 py-4">
                {/* Section A: Identity */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <Building2 className="h-4 w-4" />
                    A. Identity
                  </div>

                  {/* Property Name */}
                  <div className="space-y-2">
                    <Label htmlFor="name">Property Name *</Label>
                    <Input
                      id="name"
                      name="name"
                      placeholder="e.g., Sunrise Apartments, Green Valley Compound"
                      value={formData.name}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Property Type */}
                  <div className="space-y-2">
                    <Label>Property Type *</Label>
                    <Select
                      value={formData.propertyType}
                      onValueChange={(value) => handleSelectChange("propertyType", value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select property type" />
                      </SelectTrigger>
                      <SelectContent>
                        {propertyTypes.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            <span className="flex items-center gap-2">
                              {type.icon}
                              {type.label}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Number of Units */}
                  <div className="space-y-2">
                    <Label htmlFor="unitCount">Number of Units *</Label>
                    <Select
                      value={formData.unitCount}
                      onValueChange={(value) => handleSelectChange("unitCount", value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select number of units" />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 40, 50].map((num) => (
                          <SelectItem key={num} value={num.toString()}>
                            {num} {num === 1 ? "Unit" : "Units"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Section B: Location */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <MapPin className="h-4 w-4" />
                    B. Location
                  </div>

                  {/* Country */}
                  <div className="space-y-2">
                    <Label>{language === "fr" ? "Pays" : "Country"} *</Label>
                    <Select
                      value={formData.countryCode}
                      onValueChange={(value) => handleSelectChange("countryCode", value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={language === "fr" ? "Sélectionner un pays" : "Select country"} />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px]">
                        {countries.map((country) => (
                          <SelectItem key={country.code} value={country.code}>
                            {country.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Currency (auto-set from country, editable before first unit) */}
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <Coins className="h-4 w-4" />
                      {language === "fr" ? "Devise" : "Currency"}
                      {editingPropertyHasUnits && (
                        <Badge variant="secondary" className="text-xs gap-1">
                          <Lock className="h-3 w-3" />
                          {language === "fr" ? "Verrouillé" : "Locked"}
                        </Badge>
                      )}
                    </Label>
                    {editingPropertyHasUnits ? (
                      <div className="h-10 px-3 py-2 rounded-md border border-input bg-muted/50 text-sm flex items-center gap-2">
                        <span className="font-medium">{currentCurrency.symbol}</span>
                        <span>{currentCurrency.name} ({formData.currency})</span>
                      </div>
                    ) : (
                      <Select
                        value={formData.currency}
                        onValueChange={(value) => handleSelectChange("currency", value)}
                      >
                        <SelectTrigger>
                          <SelectValue>
                            <span className="flex items-center gap-2">
                              <span className="font-medium">{currentCurrency.symbol}</span>
                              {currentCurrency.name} ({formData.currency})
                            </span>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {/* Common currencies */}
                          <SelectItem value="XAF">FCFA - Central African CFA Franc</SelectItem>
                          <SelectItem value="XOF">CFA - West African CFA Franc</SelectItem>
                          <SelectItem value="NGN">₦ - Nigerian Naira</SelectItem>
                          <SelectItem value="GHS">₵ - Ghanaian Cedi</SelectItem>
                          <SelectItem value="KES">KSh - Kenyan Shilling</SelectItem>
                          <SelectItem value="ZAR">R - South African Rand</SelectItem>
                          <SelectItem value="USD">$ - US Dollar</SelectItem>
                          <SelectItem value="EUR">€ - Euro</SelectItem>
                          <SelectItem value="GBP">£ - British Pound</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {editingPropertyHasUnits
                        ? (language === "fr"
                          ? "La devise ne peut pas être modifiée après la création d'unités"
                          : "Currency cannot be changed after units are created")
                        : (language === "fr"
                          ? "Définie automatiquement selon le pays. Modifiable avant la création d'unités."
                          : "Auto-set based on country. Editable before creating units.")}
                    </p>
                  </div>

                  {/* City & State/Region */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="city">City *</Label>
                      <Input
                        id="city"
                        name="city"
                        placeholder="e.g., Douala, Yaoundé"
                        value={formData.city}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="state">State/Region *</Label>
                      <Input
                        id="state"
                        name="state"
                        placeholder="e.g., Littoral, Centre"
                        value={formData.state}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                  </div>

                  {/* Neighborhood / Quarter */}
                  <div className="space-y-2">
                    <Label htmlFor="neighborhood">Neighborhood / Quarter *</Label>
                    <Input
                      id="neighborhood"
                      name="neighborhood"
                      placeholder="e.g., Bonapriso, Bastos, Akwa"
                      value={formData.neighborhood}
                      onChange={handleInputChange}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      The specific quarter or neighborhood where the property is located
                    </p>
                  </div>
                </div>

                {/* Section C: Description (Internal) */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <Landmark className="h-4 w-4" />
                    C. Description (Internal Only)
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Property Notes</Label>
                    <Textarea
                      id="description"
                      name="description"
                      placeholder="Internal notes about this property (not visible to tenants)..."
                      value={formData.description}
                      onChange={handleInputChange}
                      rows={3}
                    />
                    <p className="text-xs text-muted-foreground">
                      These notes are for your reference only and will not be shown to tenants
                    </p>
                  </div>
                </div>

                {/* Section D: Media */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b pb-2">
                    <Upload className="h-4 w-4" />
                    D. Property Photos
                  </div>

                  <div className="space-y-2">
                    <Label>Photos (max {MAX_PHOTOS})</Label>
                    <div className="flex gap-2">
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
                        {isUploading ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            {uploadProgress}
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4 mr-2" />
                            Upload Photos ({formData.photos.length}/{MAX_PHOTOS})
                          </>
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Max 2MB per photo. These are property-level photos (exterior, common areas).
                    </p>
                    {formData.photos.length > 0 && (
                      <div className="grid grid-cols-4 gap-2 mt-2">
                        {formData.photos.map((photo, index) => (
                          <div key={photo} className="relative group">
                            <img
                              src={photo}
                              alt={`Photo ${index + 1}`}
                              className="w-full h-20 object-cover rounded-lg border"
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
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleCloseDialog}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {isEditMode ? "Updating..." : "Creating..."}
                    </>
                  ) : (
                    isEditMode ? "Update Property" : "Create Property"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-destructive/10 text-destructive p-4 rounded-lg">
          {error}
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}

      {/* Empty State */}
      {!isLoading && safeProperties.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No properties yet</h3>
            <p className="text-muted-foreground text-center mb-4">
              Add your first property to start managing your units
            </p>
            <Button onClick={handleOpenAddDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Add Property
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Properties Grid */}
      {!isLoading && safeProperties.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {safeProperties.map((property) => {
            const units = getUnitsByPropertyId(property.id);
            const publishedUnits = units.filter((u) => u.isPublished);

            return (
              <Card
                key={property.id}
                className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => handleViewProperty(property.id)}
              >
                {/* Property Image */}
                <div className="relative aspect-video bg-muted">
                  {property.photos && property.photos.length > 0 ? (
                    <img
                      src={property.photos[0]}
                      alt={property.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Building2 className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                  {/* Property Type Badge */}
                  <div className="absolute top-2 left-2 bg-background/90 backdrop-blur-sm px-2 py-1 rounded text-xs font-medium">
                    {getPropertyTypeLabel(property.propertyType)}
                  </div>
                </div>

                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg line-clamp-1">{property.name}</CardTitle>
                      <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                        <MapPin className="h-3 w-3" />
                        {property.neighborhood}, {property.city}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditDialog(property);
                        }}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(property.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>

                <CardContent>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1">
                        <Home className="h-4 w-4 text-muted-foreground" />
                        {units.length} / {property.unitCount} Units
                      </span>
                    </div>
                    {publishedUnits.length > 0 && (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                        {publishedUnits.length} Published
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
