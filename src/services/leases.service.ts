import { supabase } from "@/lib/supabase";

export interface LeaseData {
  applicationId?: string;
  tenantId: string;
  landlordId: string;
  unitId: string;
  propertyId: string;
  startDate: string;
  endDate?: string | null;
  monthlyRent: number;
  securityDeposit: number;
  dueDay: number;
  lateFeeAmount?: number;
  lateFeeGraceDays?: number;
  utilitiesIncluded?: {
    water?: boolean;
    electricity?: boolean;
    internet?: boolean;
    gas?: boolean;
  };
  petPolicy?: string;
  parkingSpaces?: number;
  specialTerms?: string;
  leaseDocumentUrl?: string;
}

export type LeaseStatus =
  | 'DRAFT' | 'SENT_TO_TENANT' | 'TENANT_SIGNED' | 'FULLY_SIGNED'
  | 'draft' | 'pending_tenant_signature' | 'pending_landlord_signature' | 'active' // Old statuses for backward compatibility
  | 'cancelled' | 'terminated' | 'termination_notice' | 'completed';

export interface Lease {
  id: string;
  application_id: string | null;
  tenant_id: string;
  landlord_id: string;
  unit_id: string;
  property_id: string;
  start_date: string;
  end_date: string | null;
  monthly_rent: number;
  security_deposit: number;
  due_day: number;
  late_fee_amount: number;
  late_fee_grace_days: number;
  utilities_included: Record<string, boolean>;
  pet_policy: string | null;
  parking_spaces: number;
  special_terms: string | null;
  lease_document_url: string | null; // Old field (deprecated)
  original_pdf_url: string | null; // Original uploaded PDF
  current_pdf_url: string | null; // Current version with signatures
  tenant_signed_at: string | null;
  tenant_signature_data: string | null;
  landlord_signed_at: string | null;
  landlord_signature_data: string | null;
  status: LeaseStatus;
  termination_notice_date: string | null;
  termination_reason: string | null;
  move_out_date: string | null;
  security_deposit_returned: number | null;
  security_deposit_deductions: Array<{
    description: string;
    amount: number;
  }>;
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
    property?: {
      id: string;
      name: string;
      city: string;
    };
  };
}

// ==================== LANDLORD FUNCTIONS ====================

/**
 * Create a new lease (landlord)
 */
export async function createLease(data: LeaseData): Promise<Lease> {
  const { data: lease, error } = await supabase
    .from("leases")
    .insert({
      application_id: data.applicationId || null,
      tenant_id: data.tenantId,
      landlord_id: data.landlordId,
      unit_id: data.unitId,
      property_id: data.propertyId,
      start_date: data.startDate,
      end_date: data.endDate || null,
      monthly_rent: data.monthlyRent,
      security_deposit: data.securityDeposit,
      due_day: data.dueDay,
      late_fee_amount: data.lateFeeAmount || 0,
      late_fee_grace_days: data.lateFeeGraceDays || 0,
      utilities_included: data.utilitiesIncluded || {},
      pet_policy: data.petPolicy || null,
      parking_spaces: data.parkingSpaces || 0,
      special_terms: data.specialTerms || null,
      lease_document_url: data.leaseDocumentUrl || null,
      status: "draft",
    })
    .select()
    .single();

  if (error) throw error;
  return lease;
}

/**
 * Get all leases for landlord
 */
export async function getLandlordLeases(): Promise<Lease[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("leases")
    .select(`
      *,
      tenant:profiles!leases_tenant_id_fkey(id, full_name, email),
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("landlord_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Send lease to tenant for signature
 */
export async function sendLeaseToTenant(leaseId: string): Promise<Lease> {
  const { data, error } = await supabase
    .from("leases")
    .update({ status: "SENT_TO_TENANT" })
    .eq("id", leaseId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Landlord signs the lease - stamps signature on PDF
 */
export async function landlordSignLease(
  leaseId: string,
  signatureData: string,
  signerName: string,
  currentPdfUrl: string
): Promise<Lease> {
  try {
    // Import the PDF stamping function dynamically to avoid circular dependency
    const { stampSignatureOnPDF } = await import('./pdf.service');

    // Stamp signature on PDF and get new URL
    const newPdfUrl = await stampSignatureOnPDF(
      leaseId,
      currentPdfUrl,
      signatureData,
      signerName,
      'landlord'
    );

    // Update lease record
    const { data, error } = await supabase
      .from("leases")
      .update({
        landlord_signed_at: new Date().toISOString(),
        landlord_signature_data: signatureData,
        current_pdf_url: newPdfUrl,
        status: "active", // Lease becomes active when landlord signs (both parties have signed)
      })
      .eq("id", leaseId)
      .select()
      .single();

    if (error) throw error;

    // Update unit status to occupied and unpublish from listings
    if (data) {
      const { error: unitError } = await supabase
        .from("units")
        .update({
          status: "occupied",
          is_published: false // Unpublish from public listings
        })
        .eq("id", data.unit_id);

      if (unitError) {
        console.error('Error updating unit status:', unitError);
        // Don't throw - lease is signed, unit update is secondary
      } else {
        console.log(`✅ Unit ${data.unit_id} marked as occupied and unpublished`);
      }

      // Phase 1: Auto-generate payment schedule
      try {
        const { generatePaymentSchedule } = await import('./payments.service');
        await generatePaymentSchedule(data.id);
        console.log(`✅ Payment schedule generated for lease ${data.id}`);
      } catch (paymentError) {
        console.error('Error generating payment schedule:', paymentError);
        // Don't throw - lease is signed, payment generation is secondary
        // Landlord can manually trigger payment generation if needed
      }
    }

    return data;
  } catch (error) {
    console.error('Error in landlordSignLease:', error);
    throw error;
  }
}

/**
 * Update lease details
 */
export async function updateLease(
  leaseId: string,
  updates: Partial<LeaseData>
): Promise<Lease> {
  const updateData: Record<string, unknown> = {};

  if (updates.startDate) updateData.start_date = updates.startDate;
  if (updates.endDate !== undefined) updateData.end_date = updates.endDate;
  if (updates.monthlyRent) updateData.monthly_rent = updates.monthlyRent;
  if (updates.securityDeposit) updateData.security_deposit = updates.securityDeposit;
  if (updates.dueDay) updateData.due_day = updates.dueDay;
  if (updates.lateFeeAmount !== undefined) updateData.late_fee_amount = updates.lateFeeAmount;
  if (updates.lateFeeGraceDays !== undefined) updateData.late_fee_grace_days = updates.lateFeeGraceDays;
  if (updates.utilitiesIncluded) updateData.utilities_included = updates.utilitiesIncluded;
  if (updates.petPolicy !== undefined) updateData.pet_policy = updates.petPolicy;
  if (updates.parkingSpaces !== undefined) updateData.parking_spaces = updates.parkingSpaces;
  if (updates.specialTerms !== undefined) updateData.special_terms = updates.specialTerms;
  if (updates.leaseDocumentUrl !== undefined) updateData.lease_document_url = updates.leaseDocumentUrl;

  const { data, error } = await supabase
    .from("leases")
    .update(updateData)
    .eq("id", leaseId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ==================== TENANT FUNCTIONS ====================

/**
 * Get all leases for tenant
 */
export async function getTenantLeases(): Promise<Lease[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("leases")
    .select(`
      *,
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("tenant_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Get active lease for tenant
 */
export async function getTenantActiveLease(): Promise<Lease | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("leases")
    .select(`
      *,
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("tenant_id", user.id)
    .in("status", ["active", "FULLY_SIGNED", "TENANT_SIGNED", "pending_landlord_signature"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

/**
 * Tenant signs the lease - stamps signature on PDF
 */
export async function tenantSignLease(
  leaseId: string,
  signatureData: string,
  signerName: string,
  currentPdfUrl: string
): Promise<Lease> {
  try {
    // Import the PDF stamping function dynamically to avoid circular dependency
    const { stampSignatureOnPDF } = await import('./pdf.service');

    // Stamp signature on PDF and get new URL
    const newPdfUrl = await stampSignatureOnPDF(
      leaseId,
      currentPdfUrl,
      signatureData,
      signerName,
      'tenant'
    );

    // Update lease record
    const { data, error } = await supabase
      .from("leases")
      .update({
        tenant_signed_at: new Date().toISOString(),
        tenant_signature_data: signatureData,
        current_pdf_url: newPdfUrl,
        status: "TENANT_SIGNED",
      })
      .eq("id", leaseId)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error in tenantSignLease:', error);
    throw error;
  }
}

/**
 * Tenant declines the lease
 */
export async function tenantDeclineLease(
  leaseId: string,
  reason?: string
): Promise<Lease> {
  const { data, error } = await supabase
    .from("leases")
    .update({
      status: "cancelled",
      termination_reason: reason || "Declined by tenant",
    })
    .eq("id", leaseId)
    .select()
    .single();

  if (error) throw error;

  // Mark unit as vacant again since lease was cancelled
  if (data) {
    const { error: unitError } = await supabase
      .from("units")
      .update({
        status: "vacant",
        is_published: true // Make available for new tenants
      })
      .eq("id", data.unit_id);

    if (unitError) {
      console.error('Error updating unit status:', unitError);
    } else {
      console.log(`✅ Unit ${data.unit_id} marked as vacant after lease cancellation`);
    }
  }

  return data;
}

// ==================== SHARED FUNCTIONS ====================

/**
 * Get lease by ID
 */
export async function getLeaseById(leaseId: string): Promise<Lease> {
  const { data, error } = await supabase
    .from("leases")
    .select(`
      *,
      tenant:profiles!leases_tenant_id_fkey(id, full_name, email),
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("id", leaseId)
    .single();

  if (error) throw error;
  return data;
}

/**
 * Terminate lease with notice
 */
export async function terminateLease(
  leaseId: string,
  moveOutDate: string,
  reason?: string
): Promise<Lease> {
  const { data, error } = await supabase
    .from("leases")
    .update({
      status: "termination_notice",
      termination_notice_date: new Date().toISOString(),
      move_out_date: moveOutDate,
      termination_reason: reason || null,
    })
    .eq("id", leaseId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Complete lease (after move-out)
 */
export async function completeLease(
  leaseId: string,
  depositReturned: number,
  deductions?: Array<{ description: string; amount: number }>
): Promise<Lease> {
  const { data, error } = await supabase
    .from("leases")
    .update({
      status: "completed",
      security_deposit_returned: depositReturned,
      security_deposit_deductions: deductions || [],
    })
    .eq("id", leaseId)
    .select()
    .single();

  if (error) throw error;

  // Update unit status to vacant and republish for new tenants
  if (data) {
    const { error: unitError } = await supabase
      .from("units")
      .update({
        status: "vacant",
        is_published: true // Republish for new tenants
      })
      .eq("id", data.unit_id);

    if (unitError) {
      console.error('Error updating unit status:', unitError);
    } else {
      console.log(`✅ Unit ${data.unit_id} marked as vacant and republished`);
    }
  }

  return data;
}

/**
 * Get lease statistics for landlord
 */
export async function getLandlordLeaseStats(): Promise<{
  total: number;
  active: number;
  pending: number;
  expiringSoon: number;
}> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("leases")
    .select("status, end_date")
    .eq("landlord_id", user.id);

  if (error) throw error;

  const now = new Date();
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(now.getDate() + 30);

  const stats = {
    total: data?.length || 0,
    active: 0,
    pending: 0,
    expiringSoon: 0,
  };

  if (data) {
    for (const lease of data) {
      // Count both "active" and "FULLY_SIGNED" as active leases (backward compatibility)
      if (lease.status === "active" || lease.status === "FULLY_SIGNED") {
        stats.active++;
        if (lease.end_date) {
          const endDate = new Date(lease.end_date);
          if (endDate <= thirtyDaysFromNow && endDate >= now) {
            stats.expiringSoon++;
          }
        }
      }
      if (
        lease.status === "pending_tenant_signature" ||
        lease.status === "pending_landlord_signature" ||
        lease.status === "SENT_TO_TENANT" ||
        lease.status === "TENANT_SIGNED"
      ) {
        stats.pending++;
      }
    }
  }

  return stats;
}

// ==================== TEMPLATE & UPLOAD FUNCTIONS ====================

/**
 * Download lease agreement template
 */
export async function downloadLeaseTemplate(): Promise<void> {
  try {
    const response = await fetch("/templates/lease-agreement-template.txt");
    if (!response.ok) throw new Error("Failed to fetch template");

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Lease-Agreement-Template.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Error downloading template:", error);
    throw new Error("Failed to download lease template");
  }
}

/**
 * Upload lease PDF document (original from landlord)
 */
export async function uploadLeasePDF(
  file: File,
  leaseId: string
): Promise<string> {
  try {
    // Validate file type
    if (file.type !== "application/pdf") {
      throw new Error("Only PDF files are allowed");
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      throw new Error("File size must be less than 10MB");
    }

    // Generate unique file name
    const fileExt = "pdf";
    const fileName = `leases_original/${leaseId}/${Date.now()}.${fileExt}`;

    // Upload to Supabase storage
    const { error: uploadError } = await supabase.storage
      .from("documents")
      .upload(fileName, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) throw uploadError;

    // Get public URL
    const { data } = supabase.storage
      .from("documents")
      .getPublicUrl(fileName);

    // Update lease record with original AND current PDF URLs
    const { error: updateError } = await supabase
      .from("leases")
      .update({
        original_pdf_url: data.publicUrl,
        current_pdf_url: data.publicUrl, // Initially same as original
        lease_document_url: data.publicUrl, // Keep for backward compatibility
      })
      .eq("id", leaseId);

    if (updateError) throw updateError;

    return data.publicUrl;
  } catch (error) {
    console.error("Error uploading lease PDF:", error);
    throw error;
  }
}

/**
 * Create a draft lease (simplified workflow - upload PDF later)
 */
export async function createDraftLease(data: {
  applicationId?: string;
  tenantId: string;
  landlordId: string;
  unitId: string;
  propertyId: string;
  startDate: string;
  endDate?: string | null;
  monthlyRent: number;
  securityDeposit: number;
  dueDay: number;
}): Promise<Lease> {
  const { data: lease, error } = await supabase
    .from("leases")
    .insert({
      application_id: data.applicationId || null,
      tenant_id: data.tenantId,
      landlord_id: data.landlordId,
      unit_id: data.unitId,
      property_id: data.propertyId,
      start_date: data.startDate,
      end_date: data.endDate || null,
      monthly_rent: data.monthlyRent,
      security_deposit: data.securityDeposit,
      due_day: data.dueDay,
      late_fee_amount: 0,
      late_fee_grace_days: 0,
      utilities_included: {},
      pet_policy: null,
      parking_spaces: 0,
      special_terms: null,
      lease_document_url: null, // Will be added when PDF is uploaded
      status: "draft",
    })
    .select()
    .single();

  if (error) throw error;
  return lease;
}
