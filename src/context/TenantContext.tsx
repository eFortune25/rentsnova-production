import type React from "react";
import { createContext, useContext, useState, useCallback } from "react";
import { safeGetItem, safeSetItem } from "@/lib/storage";

export interface Tenant {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  unitId?: string;
  propertyId?: string;
  moveInDate?: string;
  createdAt: Date;
}

interface TenantContextType {
  tenants: Tenant[];
  addTenant: (tenant: Omit<Tenant, "id" | "createdAt">) => Tenant;
  updateTenant: (id: string, updates: Partial<Tenant>) => void;
  deleteTenant: (id: string) => void;
  getTenantById: (id: string) => Tenant | undefined;
  getTenantByUnitId: (unitId: string) => Tenant | undefined;
  assignTenantToUnit: (tenantId: string, unitId: string, propertyId: string) => void;
  unassignTenant: (tenantId: string) => void;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

// Mock initial tenants
const initialTenants: Tenant[] = [
  {
    id: "tenant-1",
    fullName: "Marie Dupont",
    email: "marie.dupont@email.com",
    phone: "+237 6XX XXX XXX",
    unitId: "unit-1",
    propertyId: "prop-1",
    moveInDate: "2024-02-01",
    createdAt: new Date("2024-01-20"),
  },
  {
    id: "tenant-2",
    fullName: "Jean Kamga",
    email: "jean.kamga@email.com",
    phone: "+237 6XX XXX XXX",
    unitId: "unit-3",
    propertyId: "prop-2",
    moveInDate: "2024-03-15",
    createdAt: new Date("2024-03-01"),
  },
];

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [tenants, setTenants] = useState<Tenant[]>(() => {
    const stored = safeGetItem<Tenant[]>("rentsnova_tenants", []);
    return stored.length > 0 ? stored : initialTenants;
  });

  const saveTenants = (tenantsList: Tenant[]) => {
    setTenants(tenantsList);
    safeSetItem("rentsnova_tenants", tenantsList);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: saveTenants is a stable function
  const addTenant = useCallback((tenantData: Omit<Tenant, "id" | "createdAt">) => {
    const newTenant: Tenant = {
      ...tenantData,
      id: `tenant-${Date.now()}`,
      createdAt: new Date(),
    };
    const updated = [...tenants, newTenant];
    saveTenants(updated);
    return newTenant;
  }, [tenants]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: saveTenants is a stable function
  const updateTenant = useCallback((id: string, updates: Partial<Tenant>) => {
    const updated = tenants.map((t) =>
      t.id === id ? { ...t, ...updates } : t
    );
    saveTenants(updated);
  }, [tenants]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: saveTenants is a stable function
  const deleteTenant = useCallback((id: string) => {
    const updated = tenants.filter((t) => t.id !== id);
    saveTenants(updated);
  }, [tenants]);

  const getTenantById = useCallback((id: string) => {
    return tenants.find((t) => t.id === id);
  }, [tenants]);

  const getTenantByUnitId = useCallback((unitId: string) => {
    return tenants.find((t) => t.unitId === unitId);
  }, [tenants]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: saveTenants is a stable function
  const assignTenantToUnit = useCallback((tenantId: string, unitId: string, propertyId: string) => {
    const updated = tenants.map((t) =>
      t.id === tenantId ? { ...t, unitId, propertyId, moveInDate: new Date().toISOString().split("T")[0] } : t
    );
    saveTenants(updated);
  }, [tenants]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: saveTenants is a stable function
  const unassignTenant = useCallback((tenantId: string) => {
    const updated = tenants.map((t) =>
      t.id === tenantId ? { ...t, unitId: undefined, propertyId: undefined, moveInDate: undefined } : t
    );
    saveTenants(updated);
  }, [tenants]);

  return (
    <TenantContext.Provider
      value={{
        tenants,
        addTenant,
        updateTenant,
        deleteTenant,
        getTenantById,
        getTenantByUnitId,
        assignTenantToUnit,
        unassignTenant,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (context === undefined) {
    throw new Error("useTenant must be used within a TenantProvider");
  }
  return context;
}
