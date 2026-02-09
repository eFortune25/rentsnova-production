import { useState, useMemo, useEffect, useRef } from "react";
import { Search, MapPin, Bed, Bath, SlidersHorizontal, X, Building2, DoorOpen, Calendar, Loader2, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { requestTour } from "@/services/applications.service";
import { toast } from "sonner";
import { createClient } from "@supabase/supabase-js";

// Get env vars at module level
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

interface FilterState {
  city: string;
  minPrice: string;
  maxPrice: string;
  bedrooms: string;
  bathrooms: string;
}

const initialFilters: FilterState = {
  city: "",
  minPrice: "",
  maxPrice: "",
  bedrooms: "",
  bathrooms: "",
};

interface PublicUnit {
  id: string;
  label: string;
  rent_amount: number;
  bedrooms: number;
  bathrooms: number;
  photos: string[];
  video_url?: string;
  property_id: string;
}

interface PublicProperty {
  id: string;
  name: string;
  city: string;
  state: string;
  address: string;
  photos: string[];
  landlord_id: string;
}

interface ListingWithProperty extends PublicUnit {
  property?: PublicProperty & { ownerId?: string };
  rentAmount?: number;
  propertyId?: string;
}

export function ListingsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Direct state for public listings (same approach as LandingPage)
  const [publicUnits, setPublicUnits] = useState<PublicUnit[]>([]);
  const [publicProperties, setPublicProperties] = useState<PublicProperty[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Tour request state
  const [isTourDialogOpen, setIsTourDialogOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<ListingWithProperty | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [tourForm, setTourForm] = useState({
    preferredDate: "",
    preferredTime: "",
    message: "",
  });

  // Fetch published units directly - NO AUTH REQUIRED (same as LandingPage)
  useEffect(() => {
    let cancelled = false;

    async function loadPublicListings() {
      setIsLoading(true);
      setError(null);

      // Set 10 second timeout
      timeoutRef.current = setTimeout(() => {
        if (!cancelled) {
          setError("Request timed out. Please try again.");
          setIsLoading(false);
        }
      }, 10000);

      try {
        // Check if Supabase is configured
        if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
          // Use data from localStorage as fallback
          const storedUnits = localStorage.getItem("rentsnova_units");
          const storedProperties = localStorage.getItem("rentsnova_properties");

          if (storedUnits) {
            try {
              const units = JSON.parse(storedUnits);
              const publishedUnits = units.filter(
                (u: { is_published: boolean; status: string }) =>
                  u.is_published === true && u.status === "vacant"
              );
              if (!cancelled) setPublicUnits(publishedUnits);
            } catch {
              // Ignore parse errors
            }
          }

          if (storedProperties) {
            try {
              const properties = JSON.parse(storedProperties);
              if (!cancelled) setPublicProperties(properties);
            } catch {
              // Ignore parse errors
            }
          }

          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          if (!cancelled) setIsLoading(false);
          return;
        }

        // Create a fresh Supabase client for public access (same as LandingPage)
        const publicSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        });

        // Fetch published vacant units
        const result = await publicSupabase
          .from("units")
          .select("id, label, rent_amount, bedrooms, bathrooms, photos, video_url, property_id")
          .eq("is_published", true)
          .eq("status", "vacant")
          .order("created_at", { ascending: false });

        const unitsData = result.data;
        const unitsError = result.error;

        if (unitsError) {
          throw new Error(`Units fetch failed: ${unitsError.message}`);
        }

        if (!cancelled && unitsData) {
          setPublicUnits(unitsData);
        }

        // Fetch properties for those units
        if (unitsData && unitsData.length > 0) {
          const propertyIds = [...new Set(unitsData.map((u) => u.property_id))];

          const { data: propertiesData, error: propertiesError } = await publicSupabase
            .from("properties")
            .select("id, name, city, state, address, photos, landlord_id")
            .in("id", propertyIds);

          if (!propertiesError && !cancelled && propertiesData) {
            setPublicProperties(propertiesData);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load listings");
        }
      } finally {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadPublicListings();

    return () => {
      cancelled = true;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Get all published vacant units with their property details
  const vacantListings = useMemo(() => {
    return publicUnits.map((unit) => {
      const property = publicProperties.find((p) => p.id === unit.property_id);
      return {
        ...unit,
        // Map to frontend naming convention
        id: unit.id,
        label: unit.label,
        rentAmount: unit.rent_amount,
        bedrooms: unit.bedrooms,
        bathrooms: unit.bathrooms,
        photos: unit.photos,
        propertyId: unit.property_id,
        property: property ? {
          ...property,
          ownerId: property.landlord_id,
        } : undefined,
      };
    }).filter((listing) => listing.property); // Only include units with valid properties
  }, [publicUnits, publicProperties]);

  // Get unique cities for filter dropdown
  const cities = useMemo(() => {
    const citySet = new Set(publicProperties.map((p) => p?.city).filter(Boolean));
    return Array.from(citySet).sort();
  }, [publicProperties]);

  // Apply filters
  const filteredListings = useMemo(() => {
    return vacantListings.filter((listing) => {
      const property = listing.property;
      if (!property) return false;

      // Search query (name, address, city)
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesSearch =
          property.name.toLowerCase().includes(query) ||
          property.address.toLowerCase().includes(query) ||
          property.city.toLowerCase().includes(query) ||
          listing.label.toLowerCase().includes(query);
        if (!matchesSearch) return false;
      }

      // City filter
      if (filters.city && property.city !== filters.city) {
        return false;
      }

      // Price range filter
      if (filters.minPrice && listing.rentAmount < Number(filters.minPrice)) {
        return false;
      }
      if (filters.maxPrice && listing.rentAmount > Number(filters.maxPrice)) {
        return false;
      }

      // Bedrooms filter (using unit bedrooms)
      if (filters.bedrooms && listing.bedrooms !== Number(filters.bedrooms)) {
        return false;
      }

      // Bathrooms filter (using unit bathrooms)
      if (filters.bathrooms && listing.bathrooms !== Number(filters.bathrooms)) {
        return false;
      }

      return true;
    });
  }, [vacantListings, searchQuery, filters]);

  const handleFilterChange = (key: keyof FilterState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    setSearchQuery("");
  };

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price);
  };

  const handleRequestTour = (unit: (typeof filteredListings)[0]) => {
    if (!user) {
      toast.error("Please sign in to request a tour");
      navigate("/login");
      return;
    }
    setSelectedUnit(unit);
    setTourForm({ preferredDate: "", preferredTime: "", message: "" });
    setRequestSent(false);
    setIsTourDialogOpen(true);
  };

  const handleSubmitTourRequest = async () => {
    if (!selectedUnit || !user) return;

    const property = selectedUnit.property;
    if (!property) {
      toast.error("Property not found");
      return;
    }

    try {
      setIsSubmitting(true);
      await requestTour({
        unitId: selectedUnit.id,
        landlordId: property.landlord_id,
        preferredDate: tourForm.preferredDate,
        preferredTime: tourForm.preferredTime,
        message: tourForm.message,
        rentAmount: selectedUnit.rent_amount || 0,
      });

      setIsSubmitting(false);
      setRequestSent(true);
      toast.success("Tour request sent successfully!");

      // Auto-close dialog after 1.5 seconds to show "Sent" confirmation
      setTimeout(() => {
        setIsTourDialogOpen(false);
        navigate("/application");
      }, 1500);
    } catch (error) {
      console.error("Error requesting tour:", error);
      toast.error("Failed to send tour request");
      setIsSubmitting(false);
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
      <div>
        {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
        <h1 className="text-3xl font-bold tracking-tight">{t("nav.listings" as any)}</h1>
        <p className="text-muted-foreground">
          Browse available properties for rent
        </p>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by location, property name..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* City Filter */}
        <Select
          value={filters.city}
          onValueChange={(value) => handleFilterChange("city", value === "all" ? "" : value)}
        >
          <SelectTrigger className="w-full sm:w-40">
            {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
            <SelectValue placeholder={t("landing.allCities" as any)} />
          </SelectTrigger>
          <SelectContent>
            {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
            <SelectItem value="all">{t("landing.allCities" as any)}</SelectItem>
            {cities.map((city) => (
              <SelectItem key={city} value={city}>
                {city}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* More Filters Button */}
        <Sheet open={isFilterOpen} onOpenChange={setIsFilterOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" className="gap-2">
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <Badge className="ml-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription>
                Refine your search results
              </SheetDescription>
            </SheetHeader>
            <div className="grid gap-6 py-6">
              {/* Price Range */}
              <div className="space-y-4">
                <Label className="text-base font-medium">Price Range (XAF)</Label>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="minPrice" className="text-sm text-muted-foreground">Min</Label>
                    <Input
                      id="minPrice"
                      type="number"
                      placeholder="0"
                      value={filters.minPrice}
                      onChange={(e) => handleFilterChange("minPrice", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="maxPrice" className="text-sm text-muted-foreground">Max</Label>
                    <Input
                      id="maxPrice"
                      type="number"
                      placeholder="No limit"
                      value={filters.maxPrice}
                      onChange={(e) => handleFilterChange("maxPrice", e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Bedrooms */}
              <div className="space-y-2">
                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                <Label className="text-base font-medium">{t("properties.bedrooms" as any)}</Label>
                <Select
                  value={filters.bedrooms}
                  onValueChange={(value) => handleFilterChange("bedrooms", value === "any" ? "" : value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    {[1, 2, 3, 4, 5].map((num) => (
                      <SelectItem key={num} value={num.toString()}>
                        {num}+ Bedrooms
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Bathrooms */}
              <div className="space-y-2">
                {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                <Label className="text-base font-medium">{t("properties.bathrooms" as any)}</Label>
                <Select
                  value={filters.bathrooms}
                  onValueChange={(value) => handleFilterChange("bathrooms", value === "any" ? "" : value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    {[1, 2, 3, 4, 5].map((num) => (
                      <SelectItem key={num} value={num.toString()}>
                        {num}+ Bathrooms
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Clear Filters */}
              <Button
                variant="outline"
                onClick={() => {
                  clearFilters();
                  setIsFilterOpen(false);
                }}
                className="w-full"
              >
                Clear All Filters
              </Button>
            </div>
          </SheetContent>
        </Sheet>

        {/* Clear button when filters are active */}
        {(searchQuery || activeFilterCount > 0) && (
          <Button variant="ghost" size="icon" onClick={clearFilters}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Results count */}
      <div className="text-sm text-muted-foreground">
        {filteredListings.length} {filteredListings.length === 1 ? "unit" : "units"} available
      </div>

      {/* Listings Grid */}
      {filteredListings.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <DoorOpen className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No listings found</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-sm">
              {searchQuery || activeFilterCount > 0
                ? "Try adjusting your filters or search terms"
                : "No vacant units available at the moment. Check back soon!"}
            </p>
            {(searchQuery || activeFilterCount > 0) && (
              <Button variant="outline" onClick={clearFilters}>
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredListings.map((listing) => {
            const property = listing.property;
            if (!property) return null;

            return (
              <Card key={listing.id} className="group overflow-hidden hover:shadow-lg transition-shadow">
                {/* Image */}
                {property.photos && property.photos.length > 0 ? (
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img
                      src={property.photos[0]}
                      alt={property.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <Badge className="absolute top-3 left-3 bg-green-500">
                      {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                      {t("landing.available" as any)}
                    </Badge>
                  </div>
                ) : (
                  <div className="aspect-[4/3] bg-muted flex items-center justify-center">
                    <Building2 className="h-12 w-12 text-muted-foreground/30" />
                  </div>
                )}

                <CardHeader className="pb-2">
                  <div>
                    <CardTitle className="text-lg">{listing.label}</CardTitle>
                    <p className="text-sm text-muted-foreground">{property.name}</p>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" />
                    {property.city}, {property.state}
                  </div>
                </CardHeader>

                <CardContent>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <span className="text-xl font-bold text-primary">
                        {formatPrice(listing.rentAmount)} XAF
                      </span>
                      {/* biome-ignore lint/suspicious/noExplicitAny: dynamic translation key */}
                      <span className="text-sm text-muted-foreground">{t("landing.month" as any)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Bed className="h-4 w-4" />
                        <span>{listing.bedrooms || 1} BR</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Bath className="h-4 w-4" />
                        <span>{listing.bathrooms || 1} BA</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-sm text-muted-foreground mb-3 line-clamp-2">
                    {property.address}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2"
                    onClick={() => handleRequestTour(listing)}
                  >
                    <Calendar className="h-4 w-4" />
                    Request a Tour
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Tour Request Dialog */}
      <Dialog open={isTourDialogOpen} onOpenChange={setIsTourDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a Tour</DialogTitle>
            <DialogDescription>
              Schedule a tour for {selectedUnit?.label} at {selectedUnit?.property?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">Preferred Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={tourForm.preferredDate}
                  onChange={(e) => setTourForm({ ...tourForm, preferredDate: e.target.value })}
                  min={new Date().toISOString().split('T')[0]}
                  disabled={isSubmitting || requestSent}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="time">Preferred Time</Label>
                <Input
                  id="time"
                  type="time"
                  value={tourForm.preferredTime}
                  onChange={(e) => setTourForm({ ...tourForm, preferredTime: e.target.value })}
                  disabled={isSubmitting || requestSent}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="message">Message (Optional)</Label>
              <Textarea
                id="message"
                placeholder="Any specific questions or requirements?"
                value={tourForm.message}
                onChange={(e) => setTourForm({ ...tourForm, message: e.target.value })}
                rows={3}
                disabled={isSubmitting || requestSent}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsTourDialogOpen(false)}
              disabled={isSubmitting || requestSent}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitTourRequest}
              disabled={isSubmitting || requestSent || !tourForm.preferredDate || !tourForm.preferredTime}
              className={requestSent ? "bg-green-600 hover:bg-green-700" : ""}
            >
              {requestSent ? (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Sent
                </>
              ) : isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Calendar className="h-4 w-4 mr-2" />
                  Send Request
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
