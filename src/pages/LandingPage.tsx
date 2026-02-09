import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  Search,
  MapPin,
  Home,
  Users,
  Shield,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  Star,
  MessageSquare,
  AlertCircle,
  RefreshCw,
  Play,
  Video,
  Image as ImageIcon,
  X,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { conversationsService, messagesService } from "@/services";

// Get env vars at module level
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

type TabType = "rent" | "buy" | "sell";
type UserType = "landlord" | "tenant" | "agent";

interface ListingDisplay {
  id: string;
  title: string;
  property: string;
  city: string;
  rent: number;
  bedrooms: number;
  bathrooms: number;
  image: string;
  photos: string[];
  videoUrl?: string;
  photoCount: number;
  available: boolean;
  isReal?: boolean;
}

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
  photos: string[];
}

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<TabType>("rent");
  const [activeUserType, setActiveUserType] = useState<UserType>("tenant");
  const { language, setLanguage, t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Video modal state
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [currentVideoUrl, setCurrentVideoUrl] = useState<string | null>(null);
  const [currentVideoTitle, setCurrentVideoTitle] = useState<string>("");

  // Photo gallery state
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryTitle, setGalleryTitle] = useState<string>("");

  // Tour request state
  const [tourRequestOpen, setTourRequestOpen] = useState(false);
  const [selectedListing, setSelectedListing] = useState<ListingDisplay | null>(null);
  const [tourMessage, setTourMessage] = useState("");
  const [isRequestingTour, setIsRequestingTour] = useState(false);

  // Direct state for public listings
  const [publicUnits, setPublicUnits] = useState<PublicUnit[]>([]);
  const [publicProperties, setPublicProperties] = useState<PublicProperty[]>([]);
  const [isLoadingListings, setIsLoadingListings] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchAttempted, setFetchAttempted] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Fetch published units directly - NO AUTH REQUIRED
  useEffect(() => {
    let cancelled = false;

    async function loadPublicListings() {
      setIsLoadingListings(true);
      setFetchError(null);
      setFetchAttempted(true);

      // Set 10 second timeout
      timeoutRef.current = setTimeout(() => {
        if (!cancelled) {
          setFetchError("Request timed out. Please try again.");
          setIsLoadingListings(false);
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
          if (!cancelled) setIsLoadingListings(false);
          return;
        }

        // Create a fresh Supabase client for public access
        const publicSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        });

        // Fetch published vacant units
        // First try with video_url, fallback without if column doesn't exist
        let unitsData = null;
        let unitsError = null;

        const result = await publicSupabase
          .from("units")
          .select("id, label, rent_amount, bedrooms, bathrooms, photos, video_url, property_id")
          .eq("is_published", true)
          .eq("status", "vacant")
          .order("created_at", { ascending: false });

        if (result.error?.message?.includes("video_url")) {
          // video_url column doesn't exist yet, query without it
          const fallbackResult = await publicSupabase
            .from("units")
            .select("id, label, rent_amount, bedrooms, bathrooms, photos, property_id")
            .eq("is_published", true)
            .eq("status", "vacant")
            .order("created_at", { ascending: false });

          unitsData = fallbackResult.data;
          unitsError = fallbackResult.error;
        } else {
          unitsData = result.data;
          unitsError = result.error;
        }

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
            .select("id, name, city, photos")
            .in("id", propertyIds);

          if (!propertiesError && !cancelled && propertiesData) {
            setPublicProperties(propertiesData);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setFetchError(err instanceof Error ? err.message : "Failed to load listings");
        }
      } finally {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        if (!cancelled) {
          setIsLoadingListings(false);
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

  // Convert fetched data to display format
  const realListings: ListingDisplay[] = useMemo(() => {
    const listings: ListingDisplay[] = [];

    for (const unit of publicUnits) {
      const property = publicProperties.find((p) => p.id === unit.property_id);
      const unitPhotos = unit.photos || [];
      const propertyPhotos = property?.photos || [];
      const allPhotos = unitPhotos.length > 0 ? unitPhotos : propertyPhotos;

      listings.push({
        id: unit.id,
        title: unit.label || "Unit",
        property: property?.name || "Property",
        city: property?.city || "Unknown",
        rent: unit.rent_amount || 0,
        bedrooms: unit.bedrooms || 1,
        bathrooms: unit.bathrooms || 1,
        image:
          allPhotos[0] ||
          "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=400&h=300&fit=crop",
        photos: allPhotos,
        videoUrl: unit.video_url,
        photoCount: allPhotos.length,
        available: true,
        isReal: true,
      });
    }

    return listings;
  }, [publicUnits, publicProperties]);

  // Only show real listings (no mock data)
  const displayListings: ListingDisplay[] = useMemo(() => {
    return realListings;
  }, [realListings]);

  // Check for pending tour request after login/signup
  useEffect(() => {
    if (!user || user.role !== 'tenant' || realListings.length === 0) return;

    const pendingRequest = sessionStorage.getItem('pendingTourRequest');
    if (pendingRequest) {
      try {
        const { listingId, title, property } = JSON.parse(pendingRequest);
        // Find the listing
        const listing = realListings.find(l => l.id === listingId);
        if (listing) {
          // Clear the pending request
          sessionStorage.removeItem('pendingTourRequest');
          // Open the tour request modal
          setSelectedListing(listing);
          setTourMessage(`Hi! I'm interested in viewing ${title} at ${property}. When would be a good time for a tour?`);
          setTourRequestOpen(true);
        }
      } catch {
        sessionStorage.removeItem('pendingTourRequest');
      }
    }
  }, [user, realListings]);

  // Handle video play
  const handlePlayVideo = (listing: ListingDisplay) => {
    if (listing.videoUrl) {
      setCurrentVideoUrl(listing.videoUrl);
      setCurrentVideoTitle(`${listing.title} - ${listing.property}`);
      setVideoModalOpen(true);
    }
  };

  // Handle video modal close
  const handleCloseVideoModal = () => {
    setVideoModalOpen(false);
    // Pause video when closing
    if (videoRef.current) {
      videoRef.current.pause();
    }
    // Clear after animation
    setTimeout(() => {
      setCurrentVideoUrl(null);
      setCurrentVideoTitle("");
    }, 200);
  };

  // Handle photo gallery open
  const handleOpenGallery = (listing: ListingDisplay, startIndex = 0) => {
    if (listing.photos.length > 0) {
      setGalleryPhotos(listing.photos);
      setGalleryIndex(startIndex);
      setGalleryTitle(`${listing.title} - ${listing.property}`);
      setGalleryOpen(true);
    }
  };

  // Handle gallery close
  const handleCloseGallery = useCallback(() => {
    setGalleryOpen(false);
    setTimeout(() => {
      setGalleryPhotos([]);
      setGalleryIndex(0);
      setGalleryTitle("");
    }, 200);
  }, []);

  // Gallery navigation
  const handlePrevPhoto = useCallback(() => {
    setGalleryIndex((prev) => (prev > 0 ? prev - 1 : galleryPhotos.length - 1));
  }, [galleryPhotos.length]);

  const handleNextPhoto = useCallback(() => {
    setGalleryIndex((prev) => (prev < galleryPhotos.length - 1 ? prev + 1 : 0));
  }, [galleryPhotos.length]);

  // Keyboard navigation for gallery
  useEffect(() => {
    if (!galleryOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        handlePrevPhoto();
      } else if (e.key === "ArrowRight") {
        handleNextPhoto();
      } else if (e.key === "Escape") {
        handleCloseGallery();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [galleryOpen, handlePrevPhoto, handleNextPhoto, handleCloseGallery]);

  const handleRetry = () => {
    setFetchError(null);
    setIsLoadingListings(true);
    setFetchAttempted(false);
    window.location.reload();
  };

  // Handle tour request
  const handleRequestTour = (listing: ListingDisplay) => {
    if (!user) {
      // Store the tour request intent before redirecting to signup
      sessionStorage.setItem('pendingTourRequest', JSON.stringify({
        listingId: listing.id,
        title: listing.title,
        property: listing.property,
      }));
      // Redirect to signup with return intent
      navigate('/signup?intent=tour');
      return;
    }

    // Check if user is a landlord (they shouldn't request tours)
    if (user.role === 'landlord') {
      alert('Landlords cannot request tours. Please sign in as a tenant to request a tour.');
      return;
    }

    setSelectedListing(listing);
    setTourMessage(`Hi! I'm interested in viewing ${listing.title} at ${listing.property}. When would be a good time for a tour?`);
    setTourRequestOpen(true);
  };

  const handleCloseTourRequest = () => {
    setTourRequestOpen(false);
    setTimeout(() => {
      setSelectedListing(null);
      setTourMessage("");
    }, 200);
  };

  const handleSubmitTourRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing || !user || !tourMessage.trim()) return;

    setIsRequestingTour(true);

    try {
      // Find the full unit data from publicUnits
      const unit = publicUnits.find(u => u.id === selectedListing.id);
      if (!unit) {
        throw new Error('Unit not found');
      }

      // Fetch property and landlord_id using authenticated client
      // User is already logged in (we check earlier), so use their session
      const { data: propertyData, error: propertyError } = await supabase
        .from('properties')
        .select('landlord_id')
        .eq('id', unit.property_id)
        .single();

      if (propertyError) {
        console.error('Property fetch error:', propertyError);
        throw new Error(`Unable to access property details: ${propertyError.message}`);
      }

      if (!propertyData?.landlord_id) {
        console.error('Property missing landlord_id:', propertyData);
        throw new Error('This property is not properly configured. Please contact support.');
      }

      // Create conversation
      const { conversation, error: convError } = await conversationsService.create({
        property_id: unit.property_id,
        unit_id: unit.id,
        tenant_id: user.id,
        landlord_id: propertyData.landlord_id,
      });

      if (convError || !conversation) {
        throw new Error(convError || 'Failed to create conversation');
      }

      // Send initial message
      const { error: msgError } = await messagesService.send({
        conversation_id: conversation.id,
        sender_id: user.id,
        sender_role: user.role as 'tenant' | 'landlord' | 'agent',
        body: tourMessage.trim(),
      });

      if (msgError) {
        throw new Error(msgError);
      }

      // Success! Navigate to messages page
      handleCloseTourRequest();
      navigate('/messages');
    } catch (err) {
      console.error('Failed to request tour:', err);
      alert(err instanceof Error ? err.message : 'Failed to send tour request. Please try again.');
    } finally {
      setIsRequestingTour(false);
    }
  };

  const stats = [
    {
      value: `${realListings.length}`,
      label: t("landing.availableProperties"),
    },
    { value: "4+", label: t("landing.citiesCovered") },
    { value: "500+", label: t("landing.activeTenants") },
    { value: "100%", label: t("landing.digitalManagement") },
  ];

  const tabLabels: Record<TabType, string> = {
    rent: t("landing.rent"),
    buy: t("landing.buy"),
    sell: t("landing.sell"),
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Tour Request Modal */}
      <Dialog open={tourRequestOpen} onOpenChange={(open) => {
        if (!open) handleCloseTourRequest();
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Request a Tour
            </DialogTitle>
            <DialogDescription>
              {selectedListing && (
                <>
                  Send a message to the landlord about <strong>{selectedListing.title}</strong> at <strong>{selectedListing.property}</strong>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitTourRequest}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="tour-message">Your Message</Label>
                <Textarea
                  id="tour-message"
                  value={tourMessage}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setTourMessage(e.target.value)}
                  placeholder="Introduce yourself and ask about tour availability..."
                  rows={4}
                  required
                />
              </div>
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-medium mb-1">What happens next?</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  <li>Your message will be sent to the landlord</li>
                  <li>They'll respond to schedule a tour</li>
                  <li>After the tour, you can submit an application</li>
                </ol>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseTourRequest}
                disabled={isRequestingTour}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isRequestingTour || !tourMessage.trim()}>
                {isRequestingTour ? 'Sending...' : 'Send Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Photo Gallery Modal */}
      <Dialog open={galleryOpen} onOpenChange={(open) => {
        if (!open) handleCloseGallery();
      }}>
        <DialogContent className="sm:max-w-[900px] max-h-[90vh] p-0 bg-black border-none">
          <DialogHeader className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/80 to-transparent">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-white font-medium">
                {galleryTitle}
              </DialogTitle>
              <div className="flex items-center gap-2">
                <span className="text-white/70 text-sm">
                  {galleryIndex + 1} / {galleryPhotos.length}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  onClick={handleCloseGallery}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="relative flex items-center justify-center min-h-[400px] md:min-h-[500px]">
            {/* Previous button */}
            {galleryPhotos.length > 1 && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-2 z-10 text-white hover:bg-white/20 h-12 w-12"
                onClick={handlePrevPhoto}
              >
                <ChevronLeft className="h-8 w-8" />
              </Button>
            )}

            {/* Main image */}
            <div className="w-full h-full flex items-center justify-center p-12">
              {galleryPhotos[galleryIndex] ? (
                <img
                  src={galleryPhotos[galleryIndex]}
                  alt={`Photo ${galleryIndex + 1}`}
                  className="max-w-full max-h-[70vh] object-contain rounded-lg"
                />
              ) : (
                <div className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
                </div>
              )}
            </div>

            {/* Next button */}
            {galleryPhotos.length > 1 && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 z-10 text-white hover:bg-white/20 h-12 w-12"
                onClick={handleNextPhoto}
              >
                <ChevronRight className="h-8 w-8" />
              </Button>
            )}
          </div>

          {/* Thumbnail strip */}
          {galleryPhotos.length > 1 && (
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
              <div className="flex justify-center gap-2 overflow-x-auto pb-2">
                {galleryPhotos.map((photo, index) => (
                  <button
                    key={photo}
                    type="button"
                    onClick={() => setGalleryIndex(index)}
                    className={cn(
                      "flex-shrink-0 w-16 h-12 rounded overflow-hidden border-2 transition-all",
                      index === galleryIndex
                        ? "border-primary opacity-100"
                        : "border-transparent opacity-60 hover:opacity-100"
                    )}
                  >
                    <img
                      src={photo}
                      alt={`Thumbnail ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Video Modal */}
      <Dialog open={videoModalOpen} onOpenChange={(open) => {
        if (!open) handleCloseVideoModal();
      }}>
        <DialogContent className="sm:max-w-[800px] p-0 bg-black border-none">
          <DialogHeader className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/80 to-transparent">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-white font-medium">
                {currentVideoTitle}
              </DialogTitle>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={handleCloseVideoModal}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </DialogHeader>
          <div className="relative aspect-video bg-black flex items-center justify-center">
            {currentVideoUrl ? (
              // biome-ignore lint/a11y/useMediaCaption: user uploaded video tour
              <video
                ref={videoRef}
                src={currentVideoUrl}
                className="w-full h-full object-contain"
                controls
                autoPlay
                playsInline
              />
            ) : (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Navigation */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary">
              <span className="text-primary-foreground font-bold text-sm">R</span>
            </div>
            <span className="font-bold text-xl">
              Rents<span className="text-primary">Nova</span>
            </span>
            <Badge variant="warning" className="ml-2 hidden sm:inline-flex">
              Cameroon
            </Badge>
          </div>

          <nav className="hidden md:flex items-center gap-6">
            <a
              href="#features"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              {t("nav.features")}
            </a>
            <a
              href="#listings"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              {t("nav.listings")}
            </a>
            <a
              href="#about"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              {t("nav.about")}
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {/* Language Switcher */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1">
                  <Globe className="h-4 w-4" />
                  {language.toUpperCase()}
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setLanguage("en")}>
                  <span className={cn(language === "en" && "font-bold")}>English</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLanguage("fr")}>
                  <span className={cn(language === "fr" && "font-bold")}>Français</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Link to="/login">
              <Button variant="ghost" size="sm">
                {t("nav.signIn")}
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="sm">{t("nav.getStarted")}</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-orange-50/50 to-background py-16 md:py-24">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-4xl mx-auto">
            {/* Badge */}
            <Badge className="mb-6 bg-primary/10 text-primary border-primary/20 hover:bg-primary/20">
              {t("landing.badge")}
            </Badge>

            {/* Headline */}
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
              {t("landing.headline")}{" "}
              <span className="text-primary italic">{t("landing.headlineHighlight")}</span>
            </h1>

            {/* Subtitle */}
            <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              {t("landing.subtitle")}
            </p>

            {/* Tabs */}
            <div className="flex justify-center gap-1 mb-6">
              {(["rent", "buy", "sell"] as TabType[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "px-6 py-2.5 text-sm font-medium rounded-full transition-all capitalize",
                    activeTab === tab
                      ? "bg-white shadow-sm border"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tabLabels[tab]}
                </button>
              ))}
            </div>

            {/* User Type Buttons */}
            <div className="flex flex-wrap justify-center gap-3 mb-10">
              <Button
                variant={activeUserType === "landlord" ? "default" : "outline"}
                onClick={() => setActiveUserType("landlord")}
                className="gap-2"
              >
                <Star className="h-4 w-4" />
                {t("landing.imLandlord")}
              </Button>
              <Button
                variant={activeUserType === "tenant" ? "default" : "outline"}
                onClick={() => setActiveUserType("tenant")}
                className="gap-2"
              >
                <Search className="h-4 w-4" />
                {t("landing.imTenant")}
              </Button>
              <Button
                variant={activeUserType === "agent" ? "default" : "outline"}
                onClick={() => {
                  setActiveUserType("agent");
                  navigate("/signup?role=agent");
                }}
                className="gap-2"
              >
                <Building2 className="h-4 w-4" />
                {t("landing.imAgent")}
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-2xl mx-auto">
              {stats.map((stat) => (
                <div key={stat.label} className="text-center">
                  <div className="text-2xl md:text-3xl font-bold text-primary">{stat.value}</div>
                  <div className="text-xs md:text-sm text-muted-foreground">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Search Section */}
      <section className="py-8 border-b bg-background">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row gap-4 items-end max-w-4xl mx-auto">
            <div className="flex-1 w-full">
              <label className="text-sm font-medium mb-2 block">{t("landing.location")}</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder={t("landing.searchPlaceholder")} className="pl-9" />
              </div>
            </div>
            <div className="w-full md:w-40">
              <label className="text-sm font-medium mb-2 block">{t("landing.city")}</label>
              <Select>
                <SelectTrigger>
                  <SelectValue placeholder={t("landing.allCities")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("landing.allCities")}</SelectItem>
                  <SelectItem value="douala">Douala</SelectItem>
                  <SelectItem value="yaounde">Yaoundé</SelectItem>
                  <SelectItem value="bamenda">Bamenda</SelectItem>
                  <SelectItem value="buea">Buea</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-full md:w-40">
              <label className="text-sm font-medium mb-2 block">{t("landing.type")}</label>
              <Select>
                <SelectTrigger>
                  <SelectValue placeholder={t("landing.propertyType")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("landing.allTypes")}</SelectItem>
                  <SelectItem value="apartment">{t("landing.apartment")}</SelectItem>
                  <SelectItem value="house">{t("landing.house")}</SelectItem>
                  <SelectItem value="studio">{t("landing.studio")}</SelectItem>
                  <SelectItem value="villa">{t("landing.villa")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full md:w-auto gap-2">
              <Search className="h-4 w-4" />
              {t("landing.searchRentals")}
            </Button>
          </div>
        </div>
      </section>

      {/* Listings Section */}
      <section id="listings" className="py-16">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold">{t("landing.availableListings")}</h2>
              <p className="text-muted-foreground">
                {t("landing.findHome")}
                {realListings.length > 0 && (
                  <span className="ml-2 text-primary font-medium">
                    ({realListings.length} live listing{realListings.length !== 1 ? "s" : ""})
                  </span>
                )}
              </p>
            </div>
            <Link to="/signup">
              <Button variant="outline">{t("landing.viewAll")}</Button>
            </Link>
          </div>

          {/* Loading State */}
          {isLoadingListings && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4" />
              <p className="text-muted-foreground">Loading listings...</p>
            </div>
          )}

          {/* Error State */}
          {!isLoadingListings && fetchError && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="h-12 w-12 text-destructive mb-4" />
              <h3 className="text-lg font-semibold mb-2">Failed to load listings</h3>
              <p className="text-muted-foreground mb-4 max-w-md">{fetchError}</p>
              <Button onClick={handleRetry} variant="outline" className="gap-2">
                <RefreshCw className="h-4 w-4" />
                Try Again
              </Button>
            </div>
          )}

          {/* Listings Grid */}
          {!isLoadingListings && !fetchError && displayListings.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Building2 className="h-16 w-16 text-muted-foreground/30 mb-4" />
              <h3 className="text-xl font-semibold mb-2">No listings yet</h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                Be the first to list your property! Landlords can sign up and publish their units for tenants to discover.
              </p>
              <Link to="/signup">
                <Button>List Your Property</Button>
              </Link>
            </div>
          )}

          {!isLoadingListings && !fetchError && displayListings.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {displayListings.map((listing: ListingDisplay) => (
                <Card
                  key={listing.id}
                  className="overflow-hidden group hover:shadow-lg transition-shadow"
                >
                  <div
                    className="relative aspect-[4/3] overflow-hidden"
                    onClick={() => {
                      if (listing.videoUrl) {
                        handlePlayVideo(listing);
                      } else if (listing.photos.length > 0) {
                        handleOpenGallery(listing);
                      }
                    }}
                  >
                    <img
                      src={listing.image}
                      alt={listing.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {/* Top badges */}
                    <Badge className="absolute top-3 left-3 bg-green-500">
                      {t("landing.available")}
                    </Badge>
                    {listing.isReal && (
                      <Badge className="absolute top-3 right-3 bg-primary">LIVE</Badge>
                    )}
                    {/* Video play button overlay */}
                    {listing.videoUrl && (
                      <button
                        type="button"
                        className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlayVideo(listing);
                        }}
                        aria-label="Play video tour"
                      >
                        <div className="bg-primary/90 rounded-full p-4 shadow-lg transform hover:scale-110 transition-transform">
                          <Play className="h-8 w-8 text-white fill-white" />
                        </div>
                      </button>
                    )}
                    {/* Always visible play icon for videos */}
                    {listing.videoUrl && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none group-hover:opacity-0 transition-opacity">
                        <div className="bg-primary/90 rounded-full p-3 shadow-lg">
                          <Play className="h-6 w-6 text-white fill-white" />
                        </div>
                      </div>
                    )}
                    {/* Bottom media badges */}
                    <div className="absolute bottom-2 left-2 flex gap-1">
                      {listing.photoCount > 1 && (
                        <button
                          type="button"
                          className="bg-black/60 hover:bg-black/80 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1 transition-colors"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenGallery(listing);
                          }}
                          aria-label="View all photos"
                        >
                          <ImageIcon className="h-3 w-3" />
                          {listing.photoCount}
                        </button>
                      )}
                      {listing.videoUrl && (
                        <div className="bg-black/60 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
                          <Video className="h-3 w-3" />
                        </div>
                      )}
                    </div>
                  </div>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-semibold">{listing.title}</h3>
                        <p className="text-sm text-muted-foreground">{listing.property}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground mb-3">
                      <MapPin className="h-3.5 w-3.5" />
                      {listing.city}
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-lg font-bold text-primary">
                          {listing.rent?.toLocaleString()} XAF
                        </span>
                        <span className="text-sm text-muted-foreground">{t("landing.month")}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{listing.bedrooms} BR</span>
                        <span>•</span>
                        <span>{listing.bathrooms} BA</span>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t">
                      <Button
                        variant="default"
                        size="sm"
                        className="w-full gap-2"
                        onClick={() => handleRequestTour(listing)}
                      >
                        <Calendar className="h-4 w-4" />
                        Request a Tour
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">{t("landing.whyChoose")}</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              {t("landing.whyChooseSubtitle")}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Shield className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">{t("landing.secureTransparent")}</h3>
              <p className="text-sm text-muted-foreground">{t("landing.secureDesc")}</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Home className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">{t("landing.easyManagement")}</h3>
              <p className="text-sm text-muted-foreground">{t("landing.easyDesc")}</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">{t("landing.connectDirectly")}</h3>
              <p className="text-sm text-muted-foreground">{t("landing.connectDesc")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="bg-primary rounded-2xl p-8 md:p-12 text-center text-primary-foreground">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">{t("landing.readyToStart")}</h2>
            <p className="text-primary-foreground/80 mb-6 max-w-xl mx-auto">
              {t("landing.readyDesc")}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
              <Link to="/signup">
                <Button size="lg" variant="secondary">
                  {t("landing.createAccount")}
                </Button>
              </Link>
              <span className="text-white/80 text-sm">
                or <Link to="/login" className="underline hover:text-white">{t("nav.signIn")}</Link>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-6 h-6 rounded bg-primary">
                <span className="text-primary-foreground font-bold text-xs">R</span>
              </div>
              <span className="font-semibold">RentsNova</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2026 RentsNova. {t("landing.footer")}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
