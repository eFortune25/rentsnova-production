import { supabase } from "@/lib/supabase";

export interface ApplicationData {
  fullName: string;
  email: string;
  phone: string;
  idNumber: string;
  occupation: string;
  employer: string;
  monthlyIncome: number;
  moveInDate: string;
  emergencyContact: string;
  emergencyPhone: string;
  additionalNotes?: string;
}

export interface Application {
  id: string;
  tenant_id: string;
  unit_id: string;
  landlord_id: string;

  // Tour stage
  tour_requested_at: string | null;
  tour_scheduled_date: string | null;
  tour_scheduled_time: string | null;
  tour_message: string | null;
  tour_completed_at: string | null;

  // Express interest stage
  want_to_apply: boolean;
  want_to_apply_at: string | null;

  // Application form stage
  application_data: ApplicationData | null;
  application_submitted_at: string | null;

  // Decision stage
  decision: "pending" | "approved" | "rejected" | null;
  decision_at: string | null;
  decision_notes: string | null;

  // Metadata
  status: string;
  created_at: string;
  updated_at: string;

  // Joined data
  tenant?: {
    id: string;
    full_name: string;
    email: string;
  };
  unit?: {
    id: string;
    label: string;
    rent_amount: number;
    property?: {
      id: string;
      name: string;
      city: string;
    };
  };
}

// ==================== TENANT FUNCTIONS ====================

/**
 * Request a tour for a unit (creates new application)
 */
export async function requestTour(params: {
  unitId: string;
  landlordId: string;
  preferredDate: string;
  preferredTime: string;
  message?: string;
  rentAmount?: number;
}): Promise<Application> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("applications")
    .insert({
      tenant_id: user.id,
      unit_id: params.unitId,
      landlord_id: params.landlordId,
      tour_requested_at: new Date().toISOString(),
      tour_scheduled_date: params.preferredDate,
      tour_scheduled_time: params.preferredTime,
      tour_message: params.message || null,
      payment_amount: params.rentAmount || 0,
      status: "tour_requested",
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Get application by ID
 */
export async function getApplicationById(applicationId: string): Promise<Application> {
  const { data, error } = await supabase
    .from("applications")
    .select(`
      *,
      tenant:profiles!applications_tenant_id_fkey(id, full_name, email),
      unit:units(
        id,
        label,
        rent_amount,
        property_id,
        property:properties(id, name, city)
      )
    `)
    .eq("id", applicationId)
    .single();

  if (error) throw error;
  return data;
}

/**
 * Get all applications for the current tenant
 */
export async function getTenantApplications(): Promise<Application[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("applications")
    .select(`
      *,
      unit:units(
        id,
        label,
        rent_amount,
        property:properties(id, name, city)
      )
    `)
    .eq("tenant_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Express interest to apply (after tour)
 */
export async function expressInterest(applicationId: string): Promise<Application> {
  const { data, error } = await supabase
    .from("applications")
    .update({
      want_to_apply: true,
      want_to_apply_at: new Date().toISOString(),
      status: "interested",
    })
    .eq("id", applicationId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Submit application form
 */
export async function submitApplication(
  applicationId: string,
  formData: ApplicationData
): Promise<Application> {
  const { data, error } = await supabase
    .from("applications")
    .update({
      application_data: formData,
      application_submitted_at: new Date().toISOString(),
      decision: "pending",
      status: "application_submitted",
    })
    .eq("id", applicationId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Cancel an application
 */
export async function cancelApplication(applicationId: string): Promise<void> {
  const { error } = await supabase
    .from("applications")
    .update({ status: "cancelled" })
    .eq("id", applicationId);

  if (error) throw error;
}

// ==================== LANDLORD FUNCTIONS ====================

/**
 * Get all applications for landlord's properties
 */
export async function getLandlordApplications(): Promise<Application[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("applications")
    .select(`
      *,
      tenant:profiles!applications_tenant_id_fkey(id, full_name, email),
      unit:units(
        id,
        label,
        rent_amount,
        property:properties(id, name, city)
      )
    `)
    .eq("landlord_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Mark tour as completed
 */
export async function markTourCompleted(applicationId: string): Promise<Application> {
  const { data, error } = await supabase
    .from("applications")
    .update({
      tour_completed_at: new Date().toISOString(),
      status: "tour_completed",
    })
    .eq("id", applicationId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Approve an application
 */
export async function approveApplication(
  applicationId: string,
  notes?: string
): Promise<Application> {
  const { data, error } = await supabase
    .from("applications")
    .update({
      decision: "approved",
      decision_at: new Date().toISOString(),
      decision_notes: notes || null,
      status: "approved",
    })
    .eq("id", applicationId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Reject an application
 */
export async function rejectApplication(
  applicationId: string,
  notes?: string
): Promise<Application> {
  const { data, error } = await supabase
    .from("applications")
    .update({
      decision: "rejected",
      decision_at: new Date().toISOString(),
      decision_notes: notes || null,
      status: "rejected",
    })
    .eq("id", applicationId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Get application statistics for landlord
 */
export async function getLandlordApplicationStats(): Promise<{
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  tourRequests: number;
}> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("applications")
    .select("status")
    .eq("landlord_id", user.id);

  if (error) throw error;

  const stats = {
    total: data?.length || 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    tourRequests: 0,
  };

  if (data) {
    for (const app of data) {
      switch (app.status) {
        case "tour_requested":
        case "tour_scheduled":
          stats.tourRequests++;
          break;
        case "application_submitted":
          stats.pending++;
          break;
        case "approved":
          stats.approved++;
          break;
        case "rejected":
          stats.rejected++;
          break;
      }
    }
  }

  return stats;
}
