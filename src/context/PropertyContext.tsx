import type React from "react";
import { createContext, useContext, useState, useCallback, useEffect, useMemo } from "react";
import { useAuth } from "./AuthContext";
import { propertiesService, unitsService } from "@/services";
import type { Property as DBProperty, Unit as DBUnit } from "@/lib/database.types";
import { supabase, useMockData } from "@/lib/supabase";

// Property types
export type PropertyType = 'building' | 'compound' | 'house' | 'duplex' | 'apartment' | 'commercial' | 'land';

// Unit types
export type UnitType = 'studio' | 'apartment' | 'house' | 'duplex' | 'compound' | 'warehouse' | 'other';

// Frontend-compatible Property type
export interface Property {
  id: string;
  // Identity
  name: string;
  propertyType: PropertyType;
  unitCount: number;
  // Location
  country: string; // Country name (for display)
  countryCode?: string; // ISO 3166-1 alpha-2 (e.g., CM, US, FR)
  city: string;
  state: string; // State/Region
  neighborhood: string; // Quarter
  address: string; // Optional
  zip: string;
  // Currency
  currency?: string; // ISO 4217 (e.g., XAF, USD, EUR)
  currencyLocked?: boolean; // True after first unit is created
  // Description (internal)
  description: string;
  // Media
  photos: string[];
  // Meta
  createdAt: Date;
  ownerId: string;
}

// Frontend-compatible Unit type
export interface Unit {
  id: string;
  propertyId: string;
  label: string;
  unitType?: UnitType; // Studio, apartment, house, etc.
  status: "vacant" | "occupied" | "maintenance";
  rentAmount: number;
  dueDay: number; // 1-28
  bedrooms: number;
  bathrooms: number;
  squareFeet?: number; // Living area in m²
  depositAmount?: number;
  availableFrom?: string; // Date when unit becomes available
  tenantId?: string;
  photos: string[];
  videoUrl?: string;
  amenities: string[];
  description: string;
  isPublished: boolean;
  createdAt: Date;
}

interface PropertyContextType {
  properties: Property[];
  units: Unit[];
  isLoading: boolean;
  error: string | null;
  addProperty: (property: Omit<Property, "id" | "createdAt" | "units">) => Promise<Property | null>;
  updateProperty: (id: string, updates: Partial<Property>) => Promise<void>;
  deleteProperty: (id: string) => Promise<void>;
  getPropertyById: (id: string) => Property | undefined;
  addUnit: (unit: Omit<Unit, "id" | "createdAt">) => Promise<Unit | null>;
  updateUnit: (id: string, updates: Partial<Unit>) => Promise<void>;
  deleteUnit: (id: string) => Promise<void>;
  getUnitsByPropertyId: (propertyId: string) => Unit[];
  publishUnit: (unitId: string) => Promise<void>;
  unpublishUnit: (unitId: string) => Promise<void>;
  refreshData: () => Promise<void>;
}

const PropertyContext = createContext<PropertyContextType | undefined>(undefined);

// Safe conversion functions that handle null/undefined gracefully
function toFrontendProperty(dbProp: DBProperty | null | undefined, unitCount: number): Property | null {
  if (!dbProp) {
    console.warn("[PropertyContext] toFrontendProperty received null/undefined");
    return null;
  }
  try {
    return {
      id: dbProp.id || "",
      // Identity
      name: dbProp.name || "",
      propertyType: (dbProp.property_type as PropertyType) || "building",
      unitCount: dbProp.unit_count || unitCount || 1,
      // Location
      country: dbProp.country || "Cameroon",
      countryCode: dbProp.country_code || undefined,
      city: dbProp.city || "",
      state: dbProp.state || "",
      neighborhood: dbProp.neighborhood || "",
      address: dbProp.address || "",
      zip: dbProp.zip_code || "",
      // Currency
      currency: dbProp.currency || "XAF",
      currencyLocked: dbProp.currency_locked || false,
      // Description (internal)
      description: dbProp.description || "",
      // Media
      photos: Array.isArray(dbProp.photos) ? dbProp.photos : [],
      // Meta
      createdAt: dbProp.created_at ? new Date(dbProp.created_at) : new Date(),
      ownerId: dbProp.landlord_id || "",
    };
  } catch (err) {
    console.error("[PropertyContext] Error converting property:", err);
    return null;
  }
}

function toFrontendUnit(dbUnit: DBUnit | null | undefined): Unit | null {
  if (!dbUnit) {
    console.warn("[PropertyContext] toFrontendUnit received null/undefined");
    return null;
  }
  try {
    return {
      id: dbUnit.id || "",
      propertyId: dbUnit.property_id || "",
      label: dbUnit.label || "",
      unitType: dbUnit.unit_type as UnitType,
      status: dbUnit.status || "vacant",
      rentAmount: dbUnit.rent_amount || 0,
      dueDay: dbUnit.due_day || 1,
      bedrooms: dbUnit.bedrooms || 1,
      bathrooms: dbUnit.bathrooms || 1,
      squareFeet: dbUnit.square_feet,
      depositAmount: dbUnit.deposit_amount,
      availableFrom: dbUnit.available_from,
      photos: Array.isArray(dbUnit.photos) ? dbUnit.photos : [],
      videoUrl: dbUnit.video_url || "",
      amenities: Array.isArray(dbUnit.amenities) ? dbUnit.amenities : [],
      description: dbUnit.description || "",
      isPublished: dbUnit.is_published || false,
      createdAt: dbUnit.created_at ? new Date(dbUnit.created_at) : new Date(),
    };
  } catch (err) {
    console.error("[PropertyContext] Error converting unit:", err);
    return null;
  }
}

export function PropertyProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load data when user changes
  const loadData = useCallback(async () => {
    // Don't load if auth is still loading
    if (isAuthLoading) {
      console.log("[PropertyContext] Waiting for auth to complete...");
      return;
    }

    if (!user) {
      console.log("[PropertyContext] No user, clearing data");
      setProperties([]);
      setUnits([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      let dbProperties: DBProperty[] = [];
      let dbUnits: DBUnit[] = [];

      console.log("[PropertyContext] Loading data for user:", user.id, "role:", user.role);

      // Verify we have a valid session before making calls (only for real Supabase)
      if (!useMockData) {
        try {
          const { data: { session }, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) {
            console.warn("[PropertyContext] Session error:", sessionError.message);
            setProperties([]);
            setUnits([]);
            setIsLoading(false);
            return;
          }
          if (!session) {
            console.warn("[PropertyContext] No active session, skipping data load");
            setProperties([]);
            setUnits([]);
            setIsLoading(false);
            return;
          }
        } catch (sessionErr) {
          console.error("[PropertyContext] Failed to check session:", sessionErr);
          setProperties([]);
          setUnits([]);
          setIsLoading(false);
          return;
        }
      }

      try {
        if (user.role === "landlord") {
          dbProperties = await propertiesService.getByLandlord(user.id) || [];
          dbUnits = await unitsService.getByLandlord(user.id) || [];
        } else if (user.role === "agent") {
          dbProperties = await propertiesService.getByAgent(user.id) || [];
          dbUnits = await unitsService.getByAgent(user.id) || [];
        } else {
          dbUnits = await unitsService.getPublishedVacant() || [];
          dbProperties = await propertiesService.getWithPublishedUnits() || [];
        }
      } catch (fetchErr) {
        console.error("[PropertyContext] Failed to fetch data:", fetchErr);
        setError("Failed to load properties. Please try again.");
        setProperties([]);
        setUnits([]);
        setIsLoading(false);
        return;
      }

      console.log("[PropertyContext] Loaded properties:", dbProperties?.length || 0, "units:", dbUnits?.length || 0);

      // Convert to frontend format (handle empty arrays gracefully)
      const safeDbUnits = Array.isArray(dbUnits) ? dbUnits : [];
      const safeDbProperties = Array.isArray(dbProperties) ? dbProperties : [];

      const frontendUnits = safeDbUnits
        .map((u) => toFrontendUnit(u))
        .filter((u): u is Unit => u !== null);

      const frontendProperties = safeDbProperties
        .map((p) => {
          const propUnits = frontendUnits.filter((u) => u.propertyId === p?.id);
          const property = toFrontendProperty(p, propUnits.length);
          return property;
        })
        .filter((p): p is Property => p !== null);

      console.log("[PropertyContext] Converted properties:", frontendProperties.length);
      setProperties(frontendProperties);
      setUnits(frontendUnits);
    } catch (err) {
      console.error("[PropertyContext] Failed to load property data:", err);
      setError("An unexpected error occurred. Please try again.");
      setProperties([]);
      setUnits([]);
    } finally {
      setIsLoading(false);
    }
  }, [user, isAuthLoading]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: we only want to reload when user changes
  useEffect(() => {
    loadData();
  }, [user?.id, user?.role, isAuthLoading]);

  const addProperty = useCallback(async (propertyData: Omit<Property, "id" | "createdAt" | "units">): Promise<Property | null> => {
    console.log('[PropertyContext] addProperty called with:', propertyData);
    console.log('[PropertyContext] Current user:', user);

    if (!user?.id) {
      console.error('[PropertyContext] No authenticated user');
      throw new Error('You must be logged in to add a property');
    }

    if (user.role !== "landlord") {
      console.error('[PropertyContext] User is not a landlord, role:', user.role);
      throw new Error('Only landlords can add properties');
    }

    // Verify session before making the call (only for real Supabase)
    if (!useMockData) {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session) {
          console.error('[PropertyContext] Session error:', sessionError);
          throw new Error('Your session has expired. Please log in again.');
        }
        console.log('[PropertyContext] Session verified for user:', session.user.id);
      } catch (sessionErr) {
        console.error('[PropertyContext] Session check failed:', sessionErr);
        throw new Error('Failed to verify session. Please log in again.');
      }
    }

    console.log('[PropertyContext] Calling propertiesService.create...');
    try {
      const { property, error } = await propertiesService.create({
        landlord_id: user.id,
        // Identity
        name: propertyData.name,
        property_type: propertyData.propertyType || "building",
        unit_count: propertyData.unitCount || 1,
        // Location
        country: propertyData.country || "Cameroon",
        country_code: propertyData.countryCode,
        city: propertyData.city,
        state: propertyData.state,
        neighborhood: propertyData.neighborhood || "",
        address: propertyData.address || "",
        zip_code: propertyData.zip || "",
        // Currency
        currency: propertyData.currency || "XAF",
        // Description (internal)
        description: propertyData.description || "",
        // Media
        photos: propertyData.photos || [],
      });

      if (error) {
        console.error("Failed to create property:", error);
        throw new Error(error);
      }

      if (!property) {
        throw new Error('Failed to create property - no data returned');
      }

      const frontendProperty = toFrontendProperty(property, 0);
      if (!frontendProperty) {
        throw new Error('Failed to convert property data');
      }

      setProperties((prev) => [...prev, frontendProperty]);
      return frontendProperty;
    } catch (err) {
      console.error('[PropertyContext] Property creation error:', err);
      throw err;
    }
  }, [user]);

  const updateProperty = useCallback(async (id: string, updates: Partial<Property>) => {
    try {
      const { error } = await propertiesService.update(id, {
        // Identity
        name: updates.name,
        property_type: updates.propertyType,
        unit_count: updates.unitCount,
        // Location
        country: updates.country,
        country_code: updates.countryCode,
        city: updates.city,
        state: updates.state,
        neighborhood: updates.neighborhood,
        address: updates.address,
        zip_code: updates.zip,
        // Currency (only update if not locked)
        currency: updates.currency,
        // Description
        description: updates.description,
        // Media
        photos: updates.photos,
      });

      if (error) {
        console.error("Failed to update property:", error);
        return;
      }

      setProperties((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
      );
    } catch (err) {
      console.error("Update property error:", err);
    }
  }, []);

  const deleteProperty = useCallback(async (id: string) => {
    try {
      const { error } = await propertiesService.delete(id);

      if (error) {
        console.error("Failed to delete property:", error);
        return;
      }

      setProperties((prev) => prev.filter((p) => p.id !== id));
      setUnits((prev) => prev.filter((u) => u.propertyId !== id));
    } catch (err) {
      console.error("Delete property error:", err);
    }
  }, []);

  const getPropertyById = useCallback((id: string) => {
    return properties.find((p) => p.id === id);
  }, [properties]);

  const addUnit = useCallback(async (unitData: Omit<Unit, "id" | "createdAt">): Promise<Unit | null> => {
    try {
      const { unit, error } = await unitsService.create({
        property_id: unitData.propertyId,
        label: unitData.label,
        unit_type: unitData.unitType,
        bedrooms: unitData.bedrooms,
        bathrooms: unitData.bathrooms,
        square_feet: unitData.squareFeet,
        rent_amount: unitData.rentAmount,
        deposit_amount: unitData.depositAmount,
        due_day: unitData.dueDay,
        available_from: unitData.availableFrom,
        description: unitData.description,
        photos: unitData.photos,
        video_url: unitData.videoUrl,
        amenities: unitData.amenities,
      });

      if (error || !unit) {
        console.error("Failed to create unit:", error);
        return null;
      }

      const frontendUnit = toFrontendUnit(unit);
      if (!frontendUnit) {
        return null;
      }

      setUnits((prev) => [...prev, frontendUnit]);

      setProperties((prev) =>
        prev.map((p) =>
          p.id === unitData.propertyId ? { ...p, unitCount: p.unitCount + 1 } : p
        )
      );

      return frontendUnit;
    } catch (err) {
      console.error("Add unit error:", err);
      return null;
    }
  }, []);

  const updateUnit = useCallback(async (id: string, updates: Partial<Unit>) => {
    try {
      const { error } = await unitsService.update(id, {
        label: updates.label,
        unit_type: updates.unitType,
        bedrooms: updates.bedrooms,
        bathrooms: updates.bathrooms,
        square_feet: updates.squareFeet,
        rent_amount: updates.rentAmount,
        deposit_amount: updates.depositAmount,
        due_day: updates.dueDay,
        status: updates.status,
        available_from: updates.availableFrom,
        description: updates.description,
        photos: updates.photos,
        video_url: updates.videoUrl,
        amenities: updates.amenities,
      });

      if (error) {
        console.error("Failed to update unit:", error);
        return;
      }

      setUnits((prev) =>
        prev.map((u) => (u.id === id ? { ...u, ...updates } : u))
      );
    } catch (err) {
      console.error("Update unit error:", err);
    }
  }, []);

  const deleteUnit = useCallback(async (id: string) => {
    try {
      const unit = units.find((u) => u.id === id);
      const { error } = await unitsService.delete(id);

      if (error) {
        console.error("Failed to delete unit:", error);
        return;
      }

      setUnits((prev) => prev.filter((u) => u.id !== id));

      if (unit) {
        setProperties((prev) =>
          prev.map((p) =>
            p.id === unit.propertyId
              ? { ...p, unitCount: Math.max(0, p.unitCount - 1) }
              : p
          )
        );
      }
    } catch (err) {
      console.error("Delete unit error:", err);
    }
  }, [units]);

  const getUnitsByPropertyId = useCallback((propertyId: string) => {
    return units.filter((u) => u.propertyId === propertyId);
  }, [units]);

  const publishUnit = useCallback(async (unitId: string) => {
    if (!user) return;

    try {
      const { error } = await unitsService.publish(unitId, user.id);
      if (error) {
        console.error("Failed to publish unit:", error);
        return;
      }

      setUnits((prev) =>
        prev.map((u) => (u.id === unitId ? { ...u, isPublished: true } : u))
      );
    } catch (err) {
      console.error("Publish unit error:", err);
    }
  }, [user]);

  const unpublishUnit = useCallback(async (unitId: string) => {
    try {
      const { error } = await unitsService.unpublish(unitId);
      if (error) {
        console.error("Failed to unpublish unit:", error);
        return;
      }

      setUnits((prev) =>
        prev.map((u) => (u.id === unitId ? { ...u, isPublished: false } : u))
      );
    } catch (err) {
      console.error("Unpublish unit error:", err);
    }
  }, []);

  const refreshData = useCallback(async () => {
    await loadData();
  }, [loadData]);

  const contextValue = useMemo(() => ({
    properties,
    units,
    isLoading,
    error,
    addProperty,
    updateProperty,
    deleteProperty,
    getPropertyById,
    addUnit,
    updateUnit,
    deleteUnit,
    getUnitsByPropertyId,
    publishUnit,
    unpublishUnit,
    refreshData,
  }), [
    properties,
    units,
    isLoading,
    error,
    addProperty,
    updateProperty,
    deleteProperty,
    getPropertyById,
    addUnit,
    updateUnit,
    deleteUnit,
    getUnitsByPropertyId,
    publishUnit,
    unpublishUnit,
    refreshData,
  ]);

  return (
    <PropertyContext.Provider value={contextValue}>
      {children}
    </PropertyContext.Provider>
  );
}

export function useProperty() {
  const context = useContext(PropertyContext);
  if (context === undefined) {
    throw new Error("useProperty must be used within a PropertyProvider");
  }
  return context;
}
