import { supabase } from "@/lib/supabase";

// Types
export type InspectionType = "CHECK_IN" | "CHECK_OUT";
export type InspectionStatus = "DRAFT" | "SUBMITTED" | "TENANT_SIGNED" | "LOCKED";
export type MediaType = "video" | "photo";
export type FindingSeverity = "low" | "medium" | "high" | "critical";
export type SignatureRole = "tenant" | "agent" | "landlord";

export interface Inspection {
  id: string;
  type: InspectionType;
  status: InspectionStatus;
  property_id: string;
  unit_id: string;
  lease_id: string | null;
  tenant_id: string | null;
  landlord_id: string;
  agent_id: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  locked_at: string | null;
  locked_by: string | null;
  // Joined data
  property?: { name: string };
  unit?: { label: string };
  tenant?: { full_name: string; email: string };
  rooms?: InspectionRoom[];
  media?: InspectionMedia[];
  findings?: InspectionFinding[];
  signatures?: InspectionSignature[];
}

export interface InspectionRoom {
  id: string;
  inspection_id: string;
  room_name: string;
  room_order: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  media?: InspectionMedia[];
}

export interface InspectionMedia {
  id: string;
  inspection_id: string;
  room_id: string | null;
  media_type: MediaType;
  storage_path: string;
  file_name: string | null;
  duration_seconds: number | null;
  size_bytes: number;
  thumbnail_path: string | null;
  created_by: string;
  created_at: string;
}

export interface InspectionFinding {
  id: string;
  inspection_id: string;
  room_id: string | null;
  category: string | null;
  severity: FindingSeverity | null;
  description: string;
  estimated_cost: number | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface InspectionSignature {
  id: string;
  inspection_id: string;
  role: SignatureRole;
  signed_by: string;
  signed_at: string;
  signature_data: string | null;
  ip_address: string | null;
  user_agent: string | null;
}

// Limits
export const INSPECTION_LIMITS = {
  MAX_VIDEO_DURATION_SECONDS: 180, // 3 minutes
  MAX_VIDEOS_PER_INSPECTION: 10,
  MAX_TOTAL_SIZE_BYTES: 1024 * 1024 * 1024, // 1GB
};

// Default rooms for inspections
export const DEFAULT_ROOMS = [
  "Living Room",
  "Kitchen",
  "Bedroom 1",
  "Bedroom 2",
  "Bathroom 1",
  "Bathroom 2",
  "Balcony/Patio",
  "Storage",
  "Other",
];

// ============================================
// INSPECTION CRUD
// ============================================

export async function getInspections(): Promise<Inspection[]> {
  const { data, error } = await supabase
    .from("inspections")
    .select(`
      *,
      property:properties(name),
      unit:units(label)
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[InspectionsService] Error fetching inspections:", error);
    throw error;
  }

  // Fetch tenant info separately using profiles table
  const inspections = data || [];
  const tenantIds = [...new Set(inspections.filter(i => i.tenant_id).map(i => i.tenant_id))];

  if (tenantIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", tenantIds);

    const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
    for (const inspection of inspections) {
      if (inspection.tenant_id && profileMap.has(inspection.tenant_id)) {
        (inspection as any).tenant = profileMap.get(inspection.tenant_id);
      }
    }
  }

  return inspections;
}

export async function getInspectionById(id: string): Promise<Inspection | null> {
  const { data, error } = await supabase
    .from("inspections")
    .select(`
      *,
      property:properties(name),
      unit:units(label),
      rooms:inspection_rooms(*, media:inspection_media(*)),
      media:inspection_media(*),
      findings:inspection_findings(*),
      signatures:inspection_signatures(*)
    `)
    .eq("id", id)
    .single();

  if (error) {
    console.error("[InspectionsService] Error fetching inspection:", error);
    throw error;
  }

  // Fetch tenant info separately using profiles table
  if (data?.tenant_id) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("id", data.tenant_id)
      .single();

    if (profile) {
      (data as any).tenant = profile;
    }
  }

  return data;
}

export async function createInspection(data: {
  type: InspectionType;
  property_id: string;
  unit_id: string;
  lease_id?: string;
  tenant_id?: string;
  landlord_id: string;
  agent_id?: string;
  notes?: string;
}): Promise<Inspection> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("Not authenticated");

  const { data: inspection, error } = await supabase
    .from("inspections")
    .insert({
      ...data,
      status: "DRAFT",
      created_by: user.user.id,
    })
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error creating inspection:", error);
    throw error;
  }

  // Create default rooms
  const roomsToCreate = DEFAULT_ROOMS.map((room_name, index) => ({
    inspection_id: inspection.id,
    room_name,
    room_order: index,
  }));

  await supabase.from("inspection_rooms").insert(roomsToCreate);

  return inspection;
}

export async function updateInspection(
  id: string,
  updates: Partial<Pick<Inspection, "notes" | "status">>
): Promise<Inspection> {
  const { data, error } = await supabase
    .from("inspections")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error updating inspection:", error);
    throw error;
  }

  return data;
}

export async function submitInspection(id: string): Promise<Inspection> {
  const { data, error } = await supabase
    .from("inspections")
    .update({
      status: "SUBMITTED",
      submitted_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error submitting inspection:", error);
    throw error;
  }

  return data;
}

export async function lockInspection(id: string): Promise<Inspection> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("inspections")
    .update({
      status: "LOCKED",
      locked_at: new Date().toISOString(),
      locked_by: user.user.id,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error locking inspection:", error);
    throw error;
  }

  return data;
}

export async function deleteInspection(id: string): Promise<void> {
  const { error } = await supabase
    .from("inspections")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[InspectionsService] Error deleting inspection:", error);
    throw error;
  }
}

// ============================================
// ROOMS
// ============================================

export async function addRoom(
  inspection_id: string,
  room_name: string
): Promise<InspectionRoom> {
  const { data, error } = await supabase
    .from("inspection_rooms")
    .insert({ inspection_id, room_name })
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error adding room:", error);
    throw error;
  }

  return data;
}

export async function updateRoom(
  id: string,
  updates: Partial<Pick<InspectionRoom, "room_name" | "notes">>
): Promise<InspectionRoom> {
  const { data, error } = await supabase
    .from("inspection_rooms")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error updating room:", error);
    throw error;
  }

  return data;
}

export async function deleteRoom(id: string): Promise<void> {
  const { error } = await supabase
    .from("inspection_rooms")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[InspectionsService] Error deleting room:", error);
    throw error;
  }
}

// ============================================
// MEDIA
// ============================================

export async function uploadMedia(
  inspection_id: string,
  room_id: string | null,
  file: File,
  media_type: MediaType,
  duration_seconds?: number
): Promise<InspectionMedia> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("Not authenticated");

  // Check limits
  const { data: existingMedia } = await supabase
    .from("inspection_media")
    .select("size_bytes")
    .eq("inspection_id", inspection_id);

  const currentCount = existingMedia?.length || 0;
  const currentSize = existingMedia?.reduce((sum, m) => sum + (m.size_bytes || 0), 0) || 0;

  if (media_type === "video" && currentCount >= INSPECTION_LIMITS.MAX_VIDEOS_PER_INSPECTION) {
    throw new Error(`Maximum ${INSPECTION_LIMITS.MAX_VIDEOS_PER_INSPECTION} videos allowed per inspection`);
  }

  if (currentSize + file.size > INSPECTION_LIMITS.MAX_TOTAL_SIZE_BYTES) {
    throw new Error("Maximum total size of 1GB exceeded for this inspection");
  }

  if (media_type === "video" && duration_seconds && duration_seconds > INSPECTION_LIMITS.MAX_VIDEO_DURATION_SECONDS) {
    throw new Error(`Maximum video duration is ${INSPECTION_LIMITS.MAX_VIDEO_DURATION_SECONDS / 60} minutes`);
  }

  // Upload to storage
  const fileExt = file.name.split(".").pop();
  const fileName = `${inspection_id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from("inspection-media")
    .upload(fileName, file);

  if (uploadError) {
    console.error("[InspectionsService] Error uploading file:", uploadError);
    throw uploadError;
  }

  // Save metadata
  const { data, error } = await supabase
    .from("inspection_media")
    .insert({
      inspection_id,
      room_id,
      media_type,
      storage_path: fileName,
      file_name: file.name,
      duration_seconds,
      size_bytes: file.size,
      created_by: user.user.id,
    })
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error saving media metadata:", error);
    throw error;
  }

  return data;
}

export async function deleteMedia(id: string, storage_path: string): Promise<void> {
  // Delete from storage
  await supabase.storage.from("inspection-media").remove([storage_path]);

  // Delete metadata
  const { error } = await supabase
    .from("inspection_media")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[InspectionsService] Error deleting media:", error);
    throw error;
  }
}

export function getMediaUrl(storage_path: string): string {
  const { data } = supabase.storage
    .from("inspection-media")
    .getPublicUrl(storage_path);

  return data.publicUrl;
}

// ============================================
// FINDINGS
// ============================================

export async function addFinding(data: {
  inspection_id: string;
  room_id?: string;
  category?: string;
  severity?: FindingSeverity;
  description: string;
  estimated_cost?: number;
}): Promise<InspectionFinding> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("Not authenticated");

  const { data: finding, error } = await supabase
    .from("inspection_findings")
    .insert({
      ...data,
      created_by: user.user.id,
    })
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error adding finding:", error);
    throw error;
  }

  return finding;
}

export async function updateFinding(
  id: string,
  updates: Partial<Omit<InspectionFinding, "id" | "inspection_id" | "created_by" | "created_at">>
): Promise<InspectionFinding> {
  const { data, error } = await supabase
    .from("inspection_findings")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error updating finding:", error);
    throw error;
  }

  return data;
}

export async function deleteFinding(id: string): Promise<void> {
  const { error } = await supabase
    .from("inspection_findings")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[InspectionsService] Error deleting finding:", error);
    throw error;
  }
}

// ============================================
// SIGNATURES
// ============================================

export async function addSignature(data: {
  inspection_id: string;
  role: SignatureRole;
  signature_data?: string;
}): Promise<InspectionSignature> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("Not authenticated");

  const { data: signature, error } = await supabase
    .from("inspection_signatures")
    .insert({
      ...data,
      signed_by: user.user.id,
      ip_address: "", // Would need to get from request
      user_agent: navigator.userAgent,
    })
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error adding signature:", error);
    throw error;
  }

  return signature;
}

/**
 * Tenant signs the inspection and submits it back to landlord
 * Changes status from SUBMITTED to TENANT_SIGNED
 */
export async function tenantSignAndSubmit(
  inspectionId: string,
  signatureData: string
): Promise<Inspection> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("Not authenticated");

  // Check if tenant already signed (to handle re-signing)
  const { data: existingSig } = await supabase
    .from("inspection_signatures")
    .select("id")
    .eq("inspection_id", inspectionId)
    .eq("role", "tenant")
    .maybeSingle();

  if (existingSig) {
    // Update existing signature
    const { error: updateError } = await supabase
      .from("inspection_signatures")
      .update({
        signature_data: signatureData,
        signed_by: user.user.id,
        signed_at: new Date().toISOString(),
        user_agent: navigator.userAgent,
      })
      .eq("id", existingSig.id);

    if (updateError) {
      console.error("[InspectionsService] Error updating tenant signature:", updateError);
      throw updateError;
    }
  } else {
    // Insert new signature
    const { error: sigError } = await supabase
      .from("inspection_signatures")
      .insert({
        inspection_id: inspectionId,
        role: "tenant",
        signature_data: signatureData,
        signed_by: user.user.id,
        ip_address: "",
        user_agent: navigator.userAgent,
      });

    if (sigError) {
      console.error("[InspectionsService] Error adding tenant signature:", sigError);
      throw sigError;
    }
  }

  // Then update the inspection status to TENANT_SIGNED
  const { data, error } = await supabase
    .from("inspections")
    .update({
      status: "TENANT_SIGNED",
    })
    .eq("id", inspectionId)
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error updating to TENANT_SIGNED:", error);
    throw error;
  }

  return data;
}

/**
 * Landlord signs and locks the inspection (after tenant has signed)
 * Changes status from TENANT_SIGNED to LOCKED
 */
export async function landlordSignAndLock(
  inspectionId: string,
  signatureData: string
): Promise<Inspection> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("Not authenticated");

  // Check if landlord already signed (to handle re-signing)
  const { data: existingSig } = await supabase
    .from("inspection_signatures")
    .select("id")
    .eq("inspection_id", inspectionId)
    .eq("role", "landlord")
    .maybeSingle();

  if (existingSig) {
    // Update existing signature
    const { error: updateError } = await supabase
      .from("inspection_signatures")
      .update({
        signature_data: signatureData,
        signed_by: user.user.id,
        signed_at: new Date().toISOString(),
        user_agent: navigator.userAgent,
      })
      .eq("id", existingSig.id);

    if (updateError) {
      console.error("[InspectionsService] Error updating landlord signature:", updateError);
      throw updateError;
    }
  } else {
    // Insert new signature
    const { error: sigError } = await supabase
      .from("inspection_signatures")
      .insert({
        inspection_id: inspectionId,
        role: "landlord",
        signature_data: signatureData,
        signed_by: user.user.id,
        ip_address: "",
        user_agent: navigator.userAgent,
      });

    if (sigError) {
      console.error("[InspectionsService] Error adding landlord signature:", sigError);
      throw sigError;
    }
  }

  // Then lock the inspection
  const { data, error } = await supabase
    .from("inspections")
    .update({
      status: "LOCKED",
      locked_at: new Date().toISOString(),
      locked_by: user.user.id,
    })
    .eq("id", inspectionId)
    .select()
    .single();

  if (error) {
    console.error("[InspectionsService] Error locking inspection:", error);
    throw error;
  }

  return data;
}

// ============================================
// STATS
// ============================================

export async function getInspectionStats(): Promise<{
  total: number;
  draft: number;
  submitted: number;
  tenantSigned: number;
  locked: number;
}> {
  const { data, error } = await supabase
    .from("inspections")
    .select("status");

  if (error) {
    console.error("[InspectionsService] Error fetching stats:", error);
    return { total: 0, draft: 0, submitted: 0, tenantSigned: 0, locked: 0 };
  }

  const stats = {
    total: data?.length || 0,
    draft: data?.filter((i) => i.status === "DRAFT").length || 0,
    submitted: data?.filter((i) => i.status === "SUBMITTED").length || 0,
    tenantSigned: data?.filter((i) => i.status === "TENANT_SIGNED").length || 0,
    locked: data?.filter((i) => i.status === "LOCKED").length || 0,
  };

  return stats;
}
