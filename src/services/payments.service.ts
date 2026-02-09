import { supabase } from "@/lib/supabase";

// ==================== TYPES ====================

// Phase 1: New payment statuses
export type PaymentStatus =
  // Old statuses (backward compatibility)
  | "pending" | "paid" | "partial" | "overdue" | "cancelled"
  // New Phase 1 statuses
  | "UPCOMING" | "DUE" | "LATE" | "PENDING" | "PAID" | "REJECTED"
  // Phase 1 proof workflow statuses
  | "proof_uploaded" | "approved" | "rejected";

export type PaymentSource = "MANUAL" | "AUTO_GENERATED";

export interface Payment {
  id: string;
  lease_id: string;
  tenant_id: string;
  landlord_id: string;
  unit_id: string;
  property_id: string;
  amount: number;
  currency: string;
  payment_type: "rent" | "deposit" | "late_fee" | "utility" | "other";
  payment_method: string | null;
  period_start: string | null;
  period_end: string | null;
  period_label: string | null;
  due_date: string;
  status: PaymentStatus;
  paid_at: string | null;
  paid_amount: number;
  reference_number: string | null;
  transaction_id: string | null;
  notes: string | null;
  receipt_url: string | null;
  recorded_by: string | null;
  recorded_at: string | null;
  created_at: string;
  updated_at: string;
  // Phase 1 new fields
  month: string | null; // "YYYY-MM"
  days_late: number;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  source: PaymentSource;
  proof_count: number;
  last_proof_uploaded_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  // Joined data
  lease?: {
    id: string;
    monthly_rent: number;
    start_date: string;
    end_date: string | null;
  };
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
  // Phase 1: Payment proofs
  payment_proofs?: PaymentProof[];
}

// Phase 1: Simplified payment proof structure
export interface PaymentProof {
  id: string;
  payment_id: string;
  uploaded_by: string;
  file_url: string;
  file_name: string;
  notes: string | null;
  uploaded_at: string;
  review_status: "PENDING" | "APPROVED" | "REJECTED";
  review_comment: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  // v1: Enhanced fields
  paid_date: string | null;
  amount_paid: number | null;
  payment_method: string | null;
  rejection_reason: string | null;
  locked_at: string | null;
}

// Phase 1: Simplified upload proof data
export interface UploadProofData {
  paymentId: string;
  file: File;
  notes?: string;
  // v1: Enhanced fields
  paid_date: string;
  amount_paid: number;
  payment_method: string;
}

export interface PaymentStats {
  totalCollected: number;
  totalPending: number;
  totalOverdue: number;
  collectedThisMonth: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
}

export interface TenantPaymentSummary {
  totalPaid: number;
  totalDue: number;
  onTimePayments: number;
  latePayments: number;
  nextDueDate: string | null;
  nextDueAmount: number;
  currentBalance: number;
}

export interface RecordPaymentData {
  paymentId: string;
  paidAmount: number;
  paymentMethod: string;
  referenceNumber?: string;
  transactionId?: string;
  notes?: string;
  paidAt?: string;
}

export interface CreatePaymentData {
  leaseId: string;
  tenantId: string;
  landlordId: string;
  unitId: string;
  propertyId: string;
  amount: number;
  paymentType: "rent" | "deposit" | "late_fee" | "utility" | "other";
  dueDate: string;
  periodStart?: string;
  periodEnd?: string;
  periodLabel?: string;
  notes?: string;
}

// ==================== PHASE 1: AUTO-GENERATED PAYMENTS ====================

/**
 * Generate payment schedule from a fully signed lease
 * Creates monthly payment records from start_date to end_date
 */
export async function generatePaymentSchedule(leaseId: string): Promise<Payment[]> {
  try {
    // Get lease details
    const { data: lease, error: leaseError } = await supabase
      .from("leases")
      .select("*")
      .eq("id", leaseId)
      .single();

    if (leaseError) throw leaseError;
    if (!lease) throw new Error("Lease not found");

    // Parse dates
    const startDate = new Date(lease.start_date);
    const endDate = lease.end_date ? new Date(lease.end_date) : null;
    const dueDay = lease.due_day || 1; // Default to 1st of month

    // Generate monthly payments
    const payments: Partial<Payment>[] = [];
    const currentDate = new Date(startDate);

    // Set to the due day of the month
    currentDate.setDate(dueDay);
    if (currentDate < startDate) {
      // If due day already passed in start month, start from next month
      currentDate.setMonth(currentDate.getMonth() + 1);
    }

    // Generate until end date or 12 months if no end date
    const maxMonths = endDate ? 999 : 12;
    let monthCount = 0;

    while (monthCount < maxMonths) {
      // Stop if we've passed the end date
      if (endDate && currentDate > endDate) break;

      const month = currentDate.toISOString().slice(0, 7); // "YYYY-MM"
      const dueDate = currentDate.toISOString().split('T')[0]; // "YYYY-MM-DD"

      // Determine initial status
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const due = new Date(dueDate);
      due.setHours(0, 0, 0, 0);

      let status: PaymentStatus = "UPCOMING";
      if (due.getTime() === today.getTime()) {
        status = "DUE";
      } else if (due < today) {
        status = "LATE";
      }

      const monthNames = ["January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"];
      const periodLabel = `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()} Rent`;

      payments.push({
        lease_id: leaseId,
        tenant_id: lease.tenant_id,
        landlord_id: lease.landlord_id,
        unit_id: lease.unit_id,
        property_id: lease.property_id,
        amount: lease.monthly_rent,
        currency: "XAF",
        payment_type: "rent",
        due_date: dueDate,
        month: month,
        period_label: periodLabel,
        period_start: `${month}-01`,
        period_end: new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0)
          .toISOString().split('T')[0],
        status: status,
        paid_amount: 0,
        days_late: status === "LATE" ? Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)) : 0,
        source: "AUTO_GENERATED" as PaymentSource,
      });

      // Move to next month
      currentDate.setMonth(currentDate.getMonth() + 1);
      monthCount++;
    }

    // Insert all payments
    if (payments.length === 0) {
      console.warn("No payments to generate for lease:", leaseId);
      return [];
    }

    const { data, error } = await supabase
      .from("payments")
      .insert(payments)
      .select();

    if (error) throw error;

    console.log(`✅ Generated ${data.length} payment records for lease ${leaseId}`);
    return data || [];
  } catch (error) {
    console.error("Error generating payment schedule:", error);
    throw error;
  }
}

/**
 * Update payment statuses based on current date (cron job function)
 * UPCOMING → DUE → LATE
 */
export async function updatePaymentStatuses(): Promise<void> {
  try {
    const { error } = await supabase.rpc("update_payment_statuses");

    if (error) {
      console.error("Error updating payment statuses:", error);
      throw error;
    }

    console.log("✅ Payment statuses updated");
  } catch (error) {
    console.error("Error in updatePaymentStatuses:", error);
    throw error;
  }
}

// ==================== PHASE 1: PAYMENT PROOF UPLOAD ====================

/**
 * Upload payment proof (tenant)
 */
export async function uploadPaymentProof(data: UploadProofData): Promise<PaymentProof> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    // Verify tenant owns this payment
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("*")
      .eq("id", data.paymentId)
      .eq("tenant_id", user.id)
      .single();

    if (paymentError) throw paymentError;
    if (!payment) throw new Error("Payment not found or unauthorized");

    // Upload file to storage
    const fileExt = data.file.name.split('.').pop();
    const fileName = `${data.paymentId}-${Date.now()}.${fileExt}`;
    const filePath = `${user.id}/${payment.lease_id}/${data.paymentId}/${fileName}`;

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("payment-proofs")
      .upload(filePath, data.file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) throw uploadError;

    // Store the file path (we'll generate signed URLs on-demand when viewing)
    // Create payment proof record (Phase 1 - simplified structure)
    const { data: proof, error: proofError } = await supabase
      .from("payment_proofs")
      .insert({
        payment_id: data.paymentId,
        uploaded_by: user.id,
        file_url: filePath, // Store path, not URL
        file_name: data.file.name,
        notes: data.notes || null,
        // v1: Enhanced fields
        paid_date: data.paid_date,
        amount_paid: data.amount_paid,
        payment_method: data.payment_method,
      })
      .select()
      .single();

    if (proofError) throw proofError;

    // Update payment status to proof_uploaded (Phase 1)
    // The trigger update_payment_proof_count will handle this automatically
    // But we set it explicitly for clarity
    await supabase
      .from("payments")
      .update({ status: "proof_uploaded" as PaymentStatus })
      .eq("id", data.paymentId);

    console.log(`✅ Payment proof uploaded for payment ${data.paymentId}`);

    // TODO: Send notification to landlord

    return proof;
  } catch (error) {
    console.error("Error uploading payment proof:", error);
    throw error;
  }
}

/**
 * Get payment proofs for a payment with signed URLs
 */
export async function getPaymentProofs(paymentId: string): Promise<PaymentProof[]> {
  const { data, error } = await supabase
    .from("payment_proofs")
    .select("*")
    .eq("payment_id", paymentId)
    .order("uploaded_at", { ascending: false });

  if (error) throw error;
  if (!data) return [];

  // Generate signed URLs for each proof (valid for 1 hour)
  const proofsWithSignedUrls = await Promise.all(
    data.map(async (proof) => {
      const { data: urlData } = await supabase.storage
        .from("payment-proofs")
        .createSignedUrl(proof.file_url, 3600); // 1 hour

      return {
        ...proof,
        file_url: urlData?.signedUrl || proof.file_url, // Fallback to path if URL generation fails
      };
    })
  );

  return proofsWithSignedUrls;
}

/**
 * Get all pending proofs for landlord to review
 */
export async function getPendingProofsForLandlord(): Promise<PaymentProof[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("payment_proofs")
    .select(`
      *,
      payment:payments!inner(
        *,
        tenant:profiles!payments_tenant_id_fkey(id, full_name, email),
        unit:units(
          id,
          label,
          property:properties(id, name, city)
        )
      )
    `)
    .eq("payment.landlord_id", user.id)
    .eq("review_status", "PENDING")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

// ==================== PHASE 1: PAYMENT PROOF APPROVAL ====================

/**
 * Approve payment proof (landlord)
 */
export async function approvePaymentProof(
  proofId: string,
  comment?: string
): Promise<{ proof: PaymentProof; payment: Payment }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    // Get proof with payment details
    const { data: proof, error: proofError } = await supabase
      .from("payment_proofs")
      .select(`
        *,
        payment:payments!inner(*)
      `)
      .eq("id", proofId)
      .single();

    if (proofError) throw proofError;
    if (!proof) throw new Error("Payment proof not found");

    // Verify landlord owns this payment
    const payment = (proof as Record<string, unknown>).payment as Payment;
    if (payment.landlord_id !== user.id) {
      throw new Error("Unauthorized: You don't own this payment");
    }

    // Phase 1: Simplified - review status stored on payment, not on proof
    // Calculate days late (using tenant-entered paid_date)
    const proofData = proof as PaymentProof;
    const dueDate = new Date(payment.due_date);
    const paidDate = new Date(proofData.paid_date || proofData.uploaded_at);
    const daysLate = Math.max(0, Math.floor((paidDate.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)));

    // Update payment status to approved (all review status stored on payment)
    const { data: updatedPayment, error: updatePaymentError } = await supabase
      .from("payments")
      .update({
        status: "approved" as PaymentStatus,
        paid_at: proofData.paid_date || proofData.uploaded_at,
        paid_amount: proofData.amount_paid || payment.amount,
        days_late: daysLate,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", proofData.payment_id)
      .select()
      .single();

    if (updatePaymentError) throw updatePaymentError;

    console.log(`✅ Payment proof ${proofId} approved, payment ${(proof as PaymentProof).payment_id} marked as approved`);

    // TODO: Send notification to tenant

    return { proof: proof as PaymentProof, payment: updatedPayment };
  } catch (error) {
    console.error("Error approving payment proof:", error);
    throw error;
  }
}

/**
 * Reject payment proof (landlord)
 */
export async function rejectPaymentProof(
  proofId: string,
  reason: string
): Promise<{ proof: PaymentProof; payment: Payment }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    if (!reason || reason.trim() === "") {
      throw new Error("Rejection reason is required");
    }

    // Get proof with payment details
    const { data: proof, error: proofError } = await supabase
      .from("payment_proofs")
      .select(`
        *,
        payment:payments!inner(*)
      `)
      .eq("id", proofId)
      .single();

    if (proofError) throw proofError;
    if (!proof) throw new Error("Payment proof not found");

    // Verify landlord owns this payment
    const payment = (proof as Record<string, unknown>).payment as Payment;
    if (payment.landlord_id !== user.id) {
      throw new Error("Unauthorized: You don't own this payment");
    }

    // Phase 1: No review status on proof, all stored on payment
    // Update payment status to rejected
    const { data: updatedPayment, error: updatePaymentError } = await supabase
      .from("payments")
      .update({
        status: "rejected" as PaymentStatus,
        rejection_reason: reason,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", (proof as PaymentProof).payment_id)
      .select()
      .single();

    if (updatePaymentError) throw updatePaymentError;

    console.log(`✅ Payment proof ${proofId} rejected, payment ${(proof as PaymentProof).payment_id} status: rejected`);

    // TODO: Send notification to tenant with rejection reason

    return { proof: proof as PaymentProof, payment: updatedPayment };
  } catch (error) {
    console.error("Error rejecting payment proof:", error);
    throw error;
  }
}

// ==================== PHASE 1: CALENDAR DATA ====================

export interface CalendarPayment {
  date: string; // "YYYY-MM-DD"
  payments: Payment[];
  totalAmount: number;
  status: PaymentStatus; // Highest priority status for the day
}

/**
 * Get payment calendar data for a month
 */
export async function getPaymentCalendar(
  year: number,
  month: number, // 1-12
  userType: "tenant" | "landlord",
  leaseId?: string // Optional lease filter
): Promise<CalendarPayment[]> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    // Format month as "YYYY-MM"
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;

    // Build query
    let query = supabase
      .from("payments")
      .select(`
        *,
        unit:units(
          id,
          label,
          property:properties(id, name, city)
        ),
        tenant:profiles!payments_tenant_id_fkey(id, full_name, email)
      `)
      .like("month", `${monthStr}%`);

    if (userType === "tenant") {
      query = query.eq("tenant_id", user.id);
    } else {
      query = query.eq("landlord_id", user.id);
    }

    // Filter by lease if provided
    if (leaseId) {
      query = query.eq("lease_id", leaseId);
    }

    const { data: payments, error } = await query.order("due_date", { ascending: true });

    if (error) throw error;

    // Group by date
    const calendarData: Record<string, CalendarPayment> = {};

    for (const payment of payments || []) {
      if (!calendarData[payment.due_date]) {
        calendarData[payment.due_date] = {
          date: payment.due_date,
          payments: [],
          totalAmount: 0,
          status: payment.status,
        };
      }

      calendarData[payment.due_date].payments.push(payment);
      calendarData[payment.due_date].totalAmount += payment.amount;

      // Priority: LATE > DUE > PENDING > REJECTED > PAID > UPCOMING
      const statusPriority: Record<string, number> = {
        LATE: 6,
        DUE: 5,
        PENDING: 4,
        REJECTED: 3,
        PAID: 2,
        UPCOMING: 1,
      };

      const currentPriority = statusPriority[calendarData[payment.due_date].status] || 0;
      const newPriority = statusPriority[payment.status] || 0;

      if (newPriority > currentPriority) {
        calendarData[payment.due_date].status = payment.status;
      }
    }

    return Object.values(calendarData);
  } catch (error) {
    console.error("Error getting payment calendar:", error);
    throw error;
  }
}

// ==================== TENANT FUNCTIONS ====================

/**
 * Get all payments for the current tenant
 */
export async function getTenantPayments(): Promise<Payment[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("payments")
    .select(`
      *,
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("tenant_id", user.id)
    .order("due_date", { ascending: true }); // January (top) to December (bottom)

  if (error) throw error;
  return data || [];
}

/**
 * Get payments for a specific lease (tenant view)
 */
export async function getTenantLeasePayments(leaseId: string): Promise<Payment[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("payments")
    .select(`
      *,
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("lease_id", leaseId)
    .eq("tenant_id", user.id)
    .order("due_date", { ascending: true }); // January (top) to December (bottom)

  if (error) throw error;
  return data || [];
}

/**
 * Get tenant payment summary
 */
export async function getTenantPaymentSummary(): Promise<TenantPaymentSummary> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: payments, error } = await supabase
    .from("payments")
    .select("*")
    .eq("tenant_id", user.id)
    .order("due_date", { ascending: true });

  if (error) throw error;

  const now = new Date();
  let totalPaid = 0;
  let totalDue = 0;
  let onTimePayments = 0;
  let latePayments = 0;
  let nextDueDate: string | null = null;
  let nextDueAmount = 0;
  let currentBalance = 0;

  for (const payment of payments || []) {
    if (payment.status === "paid") {
      totalPaid += payment.paid_amount;
      // Check if paid on time
      if (payment.paid_at && payment.due_date) {
        const paidDate = new Date(payment.paid_at);
        const dueDate = new Date(payment.due_date);
        if (paidDate <= dueDate) {
          onTimePayments++;
        } else {
          latePayments++;
        }
      }
    } else if (payment.status === "pending" || payment.status === "overdue") {
      totalDue += payment.amount - payment.paid_amount;
      currentBalance += payment.amount - payment.paid_amount;

      // Find next due payment
      if (!nextDueDate && new Date(payment.due_date) >= now) {
        nextDueDate = payment.due_date;
        nextDueAmount = payment.amount - payment.paid_amount;
      }
    }
  }

  // If no upcoming payment found, get the first overdue
  if (!nextDueDate) {
    const overduePayment = (payments || []).find(p => p.status === "overdue");
    if (overduePayment) {
      nextDueDate = overduePayment.due_date;
      nextDueAmount = overduePayment.amount - overduePayment.paid_amount;
    }
  }

  return {
    totalPaid,
    totalDue,
    onTimePayments,
    latePayments,
    nextDueDate,
    nextDueAmount,
    currentBalance,
  };
}

// ==================== LANDLORD FUNCTIONS ====================

/**
 * Get all payments for landlord's properties
 */
export async function getLandlordPayments(filters?: {
  status?: string;
  propertyId?: string;
  unitId?: string;
  tenantId?: string;
}): Promise<Payment[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  let query = supabase
    .from("payments")
    .select(`
      *,
      tenant:profiles!payments_tenant_id_fkey(id, full_name, email),
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("landlord_id", user.id);

  if (filters?.status) {
    query = query.eq("status", filters.status);
  }
  if (filters?.propertyId) {
    query = query.eq("property_id", filters.propertyId);
  }
  if (filters?.unitId) {
    query = query.eq("unit_id", filters.unitId);
  }
  if (filters?.tenantId) {
    query = query.eq("tenant_id", filters.tenantId);
  }

  const { data, error } = await query.order("due_date", { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Get payment statistics for landlord
 */
export async function getLandlordPaymentStats(): Promise<PaymentStats> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: payments, error } = await supabase
    .from("payments")
    .select("status, amount, paid_amount, paid_at")
    .eq("landlord_id", user.id);

  if (error) throw error;

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  let totalCollected = 0;
  let totalPending = 0;
  let totalOverdue = 0;
  let collectedThisMonth = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  for (const payment of payments || []) {
    if (payment.status === "paid") {
      totalCollected += payment.paid_amount;
      paidCount++;

      if (payment.paid_at && new Date(payment.paid_at) >= startOfMonth) {
        collectedThisMonth += payment.paid_amount;
      }
    } else if (payment.status === "pending") {
      totalPending += payment.amount - payment.paid_amount;
      pendingCount++;
    } else if (payment.status === "overdue") {
      totalOverdue += payment.amount - payment.paid_amount;
      overdueCount++;
    }
  }

  return {
    totalCollected,
    totalPending,
    totalOverdue,
    collectedThisMonth,
    paidCount,
    pendingCount,
    overdueCount,
  };
}

/**
 * Record a payment (mark as paid)
 */
export async function recordPayment(data: RecordPaymentData): Promise<Payment> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Get current payment
  const { data: currentPayment, error: fetchError } = await supabase
    .from("payments")
    .select("*")
    .eq("id", data.paymentId)
    .single();

  if (fetchError) throw fetchError;

  const newPaidAmount = currentPayment.paid_amount + data.paidAmount;
  const isFullyPaid = newPaidAmount >= currentPayment.amount;

  const { data: payment, error } = await supabase
    .from("payments")
    .update({
      paid_amount: newPaidAmount,
      payment_method: data.paymentMethod,
      reference_number: data.referenceNumber || null,
      transaction_id: data.transactionId || null,
      notes: data.notes || null,
      paid_at: data.paidAt || new Date().toISOString(),
      status: isFullyPaid ? "paid" : "partial",
      recorded_by: user.id,
      recorded_at: new Date().toISOString(),
    })
    .eq("id", data.paymentId)
    .select()
    .single();

  if (error) throw error;
  return payment;
}

/**
 * Create a new payment record
 */
export async function createPayment(data: CreatePaymentData): Promise<Payment> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: payment, error } = await supabase
    .from("payments")
    .insert({
      lease_id: data.leaseId,
      tenant_id: data.tenantId,
      landlord_id: data.landlordId,
      unit_id: data.unitId,
      property_id: data.propertyId,
      amount: data.amount,
      currency: "XAF",
      payment_type: data.paymentType,
      due_date: data.dueDate,
      period_start: data.periodStart || null,
      period_end: data.periodEnd || null,
      period_label: data.periodLabel || null,
      notes: data.notes || null,
      status: new Date(data.dueDate) < new Date() ? "overdue" : "pending",
    })
    .select()
    .single();

  if (error) throw error;
  return payment;
}

/**
 * Cancel a payment
 */
export async function cancelPayment(paymentId: string): Promise<Payment> {
  const { data, error } = await supabase
    .from("payments")
    .update({ status: "cancelled" })
    .eq("id", paymentId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Get pending payments (for alerts/notifications)
 */
export async function getPendingPayments(): Promise<Payment[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("payments")
    .select(`
      *,
      tenant:profiles!payments_tenant_id_fkey(id, full_name, email),
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("landlord_id", user.id)
    .in("status", ["pending", "overdue"])
    .order("due_date", { ascending: true });

  if (error) throw error;
  return data || [];
}

/**
 * Get overdue payments
 */
export async function getOverduePayments(): Promise<Payment[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("payments")
    .select(`
      *,
      tenant:profiles!payments_tenant_id_fkey(id, full_name, email),
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("landlord_id", user.id)
    .eq("status", "overdue")
    .order("due_date", { ascending: true });

  if (error) throw error;
  return data || [];
}

// ==================== SHARED FUNCTIONS ====================

/**
 * Get payment by ID
 */
export async function getPaymentById(paymentId: string): Promise<Payment> {
  const { data, error } = await supabase
    .from("payments")
    .select(`
      *,
      tenant:profiles!payments_tenant_id_fkey(id, full_name, email),
      unit:units(
        id,
        label,
        property:properties(id, name, city)
      )
    `)
    .eq("id", paymentId)
    .single();

  if (error) throw error;
  return data;
}

/**
 * Generate payments for a lease (can be called manually)
 */
export async function generateLeasePayments(leaseId: string): Promise<void> {
  const { error } = await supabase.rpc("generate_lease_payments", {
    p_lease_id: leaseId,
  });

  if (error) {
    console.error("Error generating lease payments:", error);
    throw error;
  }
}

/**
 * Update overdue payments status
 */
export async function updateOverduePayments(): Promise<void> {
  const { error } = await supabase.rpc("update_overdue_payments");

  if (error) {
    console.error("Error updating overdue payments:", error);
    throw error;
  }
}
