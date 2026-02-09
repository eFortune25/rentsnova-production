import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClipboardCheck,
  ArrowLeft,
  Building2,
  Home,
  User,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useProperty } from "@/context/PropertyContext";
import { createInspection, type InspectionType } from "@/services/inspections.service";
import { supabase } from "@/lib/supabase";

interface Lease {
  id: string;
  unit_id: string;
  tenant_id: string;
  tenant?: { full_name: string; email: string };
  status: string;
}

export function NewInspectionPage() {
  const { user } = useAuth();
  const { properties, units } = useProperty();
  const navigate = useNavigate();

  // Tenants cannot create inspections - redirect them
  useEffect(() => {
    if (user?.role === "tenant") {
      navigate("/inspections");
    }
  }, [user, navigate]);

  // Don't render for tenants
  if (user?.role === "tenant") {
    return null;
  }

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [inspectionType, setInspectionType] = useState<InspectionType>("CHECK_IN");
  const [propertyId, setPropertyId] = useState<string>("");
  const [unitId, setUnitId] = useState<string>("");
  const [leaseId, setLeaseId] = useState<string>("");
  const [notes, setNotes] = useState("");

  // Leases for selected unit
  const [leases, setLeases] = useState<Lease[]>([]);
  const [loadingLeases, setLoadingLeases] = useState(false);

  // Filter units by selected property
  const filteredUnits = units.filter((u) => u.propertyId === propertyId);

  // Load leases when unit changes
  useEffect(() => {
    if (!unitId) {
      setLeases([]);
      setLeaseId("");
      return;
    }

    const loadLeases = async () => {
      setLoadingLeases(true);
      try {
        const { data, error } = await supabase
          .from("leases")
          .select(`
            id,
            unit_id,
            tenant_id,
            status,
            tenant:profiles!leases_tenant_id_fkey(full_name, email)
          `)
          .eq("unit_id", unitId)
          .in("status", ["active", "pending", "pending_tenant_signature", "pending_landlord_signature"]);

        if (error) throw error;
        // Transform the data to handle the tenant relationship properly
        const transformedData = (data || []).map((lease: any) => ({
          ...lease,
          tenant: Array.isArray(lease.tenant) ? lease.tenant[0] : lease.tenant,
        }));
        setLeases(transformedData);
      } catch (err) {
        console.error("Error loading leases:", err);
      } finally {
        setLoadingLeases(false);
      }
    };

    loadLeases();
  }, [unitId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!propertyId || !unitId) {
      setError("Please select a property and unit");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Get landlord ID from property
      const property = properties.find((p) => p.id === propertyId);
      if (!property) throw new Error("Property not found");

      // Handle "none" value as no lease selected
      const actualLeaseId = leaseId && leaseId !== "none" ? leaseId : undefined;
      const selectedLease = actualLeaseId ? leases.find((l) => l.id === actualLeaseId) : undefined;

      const inspection = await createInspection({
        type: inspectionType,
        property_id: propertyId,
        unit_id: unitId,
        lease_id: actualLeaseId,
        tenant_id: selectedLease?.tenant_id || undefined,
        landlord_id: property.ownerId,
        agent_id: user?.role === "agent" ? user.id : undefined,
        notes: notes || undefined,
      });

      // Navigate to the inspection detail page
      navigate(`/inspections/${inspection.id}`);
    } catch (err) {
      console.error("Error creating inspection:", err);
      setError(err instanceof Error ? err.message : "Failed to create inspection");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/inspections")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6" />
            New Inspection
          </h1>
          <p className="text-muted-foreground">
            Create a new check-in or check-out inspection
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Inspection Details</CardTitle>
            <CardDescription>
              Select the type, property, unit, and optionally link to a lease
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Error */}
            {error && (
              <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm">
                {error}
              </div>
            )}

            {/* Inspection Type */}
            <div className="space-y-2">
              <Label>Inspection Type</Label>
              <div className="grid grid-cols-2 gap-4">
                <Button
                  type="button"
                  variant={inspectionType === "CHECK_IN" ? "default" : "outline"}
                  className="h-auto py-4 flex flex-col gap-1"
                  onClick={() => setInspectionType("CHECK_IN")}
                >
                  <span className="font-semibold">Check-In</span>
                  <span className="text-xs opacity-80">Move-in inspection</span>
                </Button>
                <Button
                  type="button"
                  variant={inspectionType === "CHECK_OUT" ? "default" : "outline"}
                  className="h-auto py-4 flex flex-col gap-1"
                  onClick={() => setInspectionType("CHECK_OUT")}
                >
                  <span className="font-semibold">Check-Out</span>
                  <span className="text-xs opacity-80">Move-out inspection</span>
                </Button>
              </div>
            </div>

            {/* Property */}
            <div className="space-y-2">
              <Label htmlFor="property">
                <Building2 className="h-4 w-4 inline mr-1" />
                Property
              </Label>
              <Select value={propertyId} onValueChange={(value) => {
                setPropertyId(value);
                setUnitId("");
                setLeaseId("");
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a property" />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((property) => (
                    <SelectItem key={property.id} value={property.id}>
                      {property.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Unit */}
            <div className="space-y-2">
              <Label htmlFor="unit">
                <Home className="h-4 w-4 inline mr-1" />
                Unit
              </Label>
              <Select
                value={unitId}
                onValueChange={(value) => {
                  setUnitId(value);
                  setLeaseId("");
                }}
                disabled={!propertyId}
              >
                <SelectTrigger>
                  <SelectValue placeholder={propertyId ? "Select a unit" : "Select property first"} />
                </SelectTrigger>
                <SelectContent>
                  {filteredUnits.map((unit) => (
                    <SelectItem key={unit.id} value={unit.id}>
                      {unit.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Lease (optional) */}
            <div className="space-y-2">
              <Label htmlFor="lease">
                <User className="h-4 w-4 inline mr-1" />
                Lease / Tenant (Optional)
              </Label>
              <Select
                value={leaseId}
                onValueChange={setLeaseId}
                disabled={!unitId || loadingLeases}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingLeases
                        ? "Loading..."
                        : leases.length === 0
                        ? "No active leases"
                        : "Select a lease (optional)"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No lease selected</SelectItem>
                  {leases.filter(lease => lease.id).map((lease) => (
                    <SelectItem key={lease.id} value={lease.id}>
                      {lease.tenant?.full_name || lease.tenant?.email || "Unknown Tenant"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Link this inspection to a specific tenant's lease
              </p>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">
                <FileText className="h-4 w-4 inline mr-1" />
                Notes (Optional)
              </Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any initial notes about this inspection..."
                rows={3}
              />
            </div>

            {/* Submit */}
            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => navigate("/inspections")}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create Inspection"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}

export default NewInspectionPage;
