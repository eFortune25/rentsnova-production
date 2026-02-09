import { supabase } from "@/lib/supabase";

export interface RentTrustScore {
  score: number; // 0-100
  label: "Excellent" | "Good" | "Fair" | "Risky" | "NEW";
  labelColor: string;
  totalPayments: number;
  onTimePayments: number;
  latePayments: number;
  overduePayments: number;
  rejectedProofs: number;
  onTimePercentage: number;
  consecutiveOnTime: number;
  tenancyMonths: number;
  lastUpdated: string;
  // For display context
  historyNote: string;
  // Keep grade for backwards compatibility but set to label
  grade: "Excellent" | "Good" | "Fair" | "Risky" | "NEW";
  gradeColor: string;
  // Legacy fields for compatibility
  longestStreak: number;
  averageDaysLate: number;
  missedPayments: number;
  breakdown: {
    paymentHistory: number;
    consistency: number;
    tenure: number;
    recentBehavior: number;
  };
}

export interface LandlordRentTrustStats {
  averageTenantScore: number;
  totalTenants: number;
  tenantsWithGoodScore: number;
  tenantsAtRisk: number;
  collectionRate: number;
  tenantScores: Array<{
    tenantId: string;
    tenantName: string;
    unitLabel: string;
    propertyName: string;
    score: RentTrustScore;
  }>;
}

function getLabel(score: number): RentTrustScore["label"] {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 50) return "Fair";
  return "Risky";
}

function getLabelColor(label: RentTrustScore["label"]): string {
  switch (label) {
    case "Excellent":
      return "text-emerald-600";
    case "Good":
      return "text-green-600";
    case "Fair":
      return "text-yellow-600";
    case "Risky":
      return "text-red-600";
    case "NEW":
      return "text-gray-500";
    default:
      return "text-gray-500";
  }
}

export async function getTenantRentTrustScore(tenantId?: string): Promise<RentTrustScore> {
  try {
    // Get current user if no tenantId provided
    let userId = tenantId;
    if (!userId) {
      const { data: { user } } = await supabase.auth.getUser();
      userId = user?.id;
    }

    if (!userId) {
      return getNewTenantScore();
    }

    // Fetch all payments for this tenant's leases
    const { data: leases } = await supabase
      .from("leases")
      .select("id, start_date")
      .eq("tenant_id", userId);

    if (!leases || leases.length === 0) {
      return getNewTenantScore();
    }

    const leaseIds = leases.map(l => l.id);

    // Fetch all payments for these leases
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("*")
      .in("lease_id", leaseIds)
      .order("due_date", { ascending: true });

    if (paymentsError) {
      console.error("Error fetching payments for RentTrust:", paymentsError);
      return getNewTenantScore();
    }

    if (!payments || payments.length === 0) {
      return getNewTenantScore();
    }

    // Calculate metrics based on v1 rules
    const now = new Date();
    let onTimeCount = 0;
    let lateCount = 0;
    let overdueCount = 0;
    let rejectedProofCount = 0;
    let totalDuePayments = 0;
    let currentStreak = 0;

    for (const payment of payments) {
      const status = payment.status?.toLowerCase() || "";
      const dueDate = new Date(payment.due_date);
      const paidAt = payment.paid_at ? new Date(payment.paid_at) : null;

      // Only count payments that are due (due date has passed or payment made)
      if (dueDate <= now || paidAt) {
        totalDuePayments++;

        // Check payment status
        if (status === "paid" || status === "approved") {
          // Check if paid on time (paid before or on due date)
          if (paidAt && paidAt <= dueDate) {
            onTimeCount++;
            currentStreak++;
          } else if (paidAt) {
            // Paid but late
            lateCount++;
            currentStreak = 0;
          }
        } else if (status === "overdue" || status === "late") {
          // Currently overdue/late
          overdueCount++;
          currentStreak = 0;
        } else if (status === "rejected") {
          // Rejected proof
          rejectedProofCount++;
        } else if (status === "pending" || status === "proof_uploaded") {
          // Still pending - check if past due
          if (dueDate < now) {
            lateCount++;
            currentStreak = 0;
          }
        }
      }
    }

    // If no due payments yet, return new tenant score
    if (totalDuePayments === 0) {
      return getNewTenantScore();
    }

    // Calculate on-time rate as base score
    const onTimePercentage = (onTimeCount / totalDuePayments) * 100;

    // Start with on-time rate as base
    let score = onTimePercentage;

    // Apply penalties for negative behavior only
    // -10 per late payment
    score -= lateCount * 10;
    // -20 per overdue payment
    score -= overdueCount * 20;
    // -5 per rejected proof
    score -= rejectedProofCount * 5;

    // Clamp score between 0-100
    score = Math.max(0, Math.min(100, Math.round(score)));

    // Special case: If all due payments are on-time and no penalties, score is 100
    if (onTimeCount === totalDuePayments && lateCount === 0 && overdueCount === 0 && rejectedProofCount === 0) {
      score = 100;
    }

    const label = getLabel(score);
    const labelColor = getLabelColor(label);

    // Calculate tenancy length for context note
    const firstPaymentDate = payments[0]?.due_date ? new Date(payments[0].due_date) : now;
    const tenancyMonths = Math.max(1, Math.floor((now.getTime() - firstPaymentDate.getTime()) / (1000 * 60 * 60 * 24 * 30)));

    const historyNote = `Based on ${totalDuePayments} payment${totalDuePayments !== 1 ? 's' : ''} over ${tenancyMonths} month${tenancyMonths !== 1 ? 's' : ''}`;

    return {
      score,
      label,
      labelColor,
      totalPayments: totalDuePayments,
      onTimePayments: onTimeCount,
      latePayments: lateCount,
      overduePayments: overdueCount,
      rejectedProofs: rejectedProofCount,
      onTimePercentage: Math.round(onTimePercentage),
      consecutiveOnTime: currentStreak,
      tenancyMonths,
      lastUpdated: new Date().toISOString(),
      historyNote,
      // Backwards compatibility
      grade: label,
      gradeColor: labelColor,
      longestStreak: currentStreak,
      averageDaysLate: 0,
      missedPayments: overdueCount,
      breakdown: {
        paymentHistory: Math.round(onTimePercentage),
        consistency: 0,
        tenure: 0,
        recentBehavior: 0,
      },
    };
  } catch (error) {
    console.error("Error calculating RentTrust score:", error);
    return getNewTenantScore();
  }
}

function getNewTenantScore(): RentTrustScore {
  return {
    score: 0,
    label: "NEW",
    labelColor: "text-gray-500",
    totalPayments: 0,
    onTimePayments: 0,
    latePayments: 0,
    overduePayments: 0,
    rejectedProofs: 0,
    onTimePercentage: 0,
    consecutiveOnTime: 0,
    tenancyMonths: 0,
    lastUpdated: new Date().toISOString(),
    historyNote: "No payment history yet",
    // Backwards compatibility
    grade: "NEW",
    gradeColor: "text-gray-500",
    longestStreak: 0,
    averageDaysLate: 0,
    missedPayments: 0,
    breakdown: {
      paymentHistory: 0,
      consistency: 0,
      tenure: 0,
      recentBehavior: 0,
    },
  };
}

export async function getLandlordRentTrustStats(): Promise<LandlordRentTrustStats> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return getEmptyLandlordStats();
    }

    // Get all active leases for this landlord's properties
    const { data: leases, error: leasesError } = await supabase
      .from("leases")
      .select(`
        id,
        tenant_id,
        tenant:profiles!leases_tenant_id_fkey(id, full_name),
        unit:units!leases_unit_id_fkey(
          label,
          property:properties(id, name, landlord_id)
        )
      `)
      .eq("status", "active");

    if (leasesError) {
      console.error("Error fetching leases for landlord:", leasesError);
      return getEmptyLandlordStats();
    }

    // Filter to only this landlord's leases
    const landlordLeases = (leases || []).filter((lease) => {
      const unit = Array.isArray(lease.unit) ? lease.unit[0] : lease.unit;
      const property = unit?.property ? (Array.isArray(unit.property) ? unit.property[0] : unit.property) : null;
      return property?.landlord_id === user.id;
    });

    if (landlordLeases.length === 0) {
      return getEmptyLandlordStats();
    }

    // Calculate scores for each tenant
    const tenantScores: LandlordRentTrustStats["tenantScores"] = [];
    let totalScore = 0;
    let goodScoreCount = 0;
    let atRiskCount = 0;

    for (const lease of landlordLeases) {
      const tenant = Array.isArray(lease.tenant) ? lease.tenant[0] : lease.tenant;
      const unit = Array.isArray(lease.unit) ? lease.unit[0] : lease.unit;
      const property = unit?.property ? (Array.isArray(unit.property) ? unit.property[0] : unit.property) : null;

      if (!tenant?.id) continue;

      const score = await getTenantRentTrustScore(tenant.id);

      tenantScores.push({
        tenantId: tenant.id,
        tenantName: tenant.full_name || "Unknown Tenant",
        unitLabel: unit?.label || "Unknown Unit",
        propertyName: property?.name || "Unknown Property",
        score,
      });

      if (score.label !== "NEW") {
        totalScore += score.score;
        // Good standing: 75+ (Good or Excellent)
        if (score.score >= 75) goodScoreCount++;
        // At risk: <50 (Risky)
        if (score.score < 50) atRiskCount++;
      }
    }

    const scoredTenants = tenantScores.filter(t => t.score.label !== "NEW");
    const averageScore = scoredTenants.length > 0 ? Math.round(totalScore / scoredTenants.length) : 0;

    // Calculate collection rate
    const { data: payments } = await supabase
      .from("payments")
      .select("amount, paid_amount, status")
      .in("lease_id", landlordLeases.map(l => l.id));

    let totalDue = 0;
    let totalCollected = 0;
    for (const payment of payments || []) {
      totalDue += payment.amount || 0;
      totalCollected += payment.paid_amount || 0;
    }
    const collectionRate = totalDue > 0 ? Math.round((totalCollected / totalDue) * 100) : 0;

    return {
      averageTenantScore: averageScore,
      totalTenants: tenantScores.length,
      tenantsWithGoodScore: goodScoreCount,
      tenantsAtRisk: atRiskCount,
      collectionRate,
      tenantScores: tenantScores.sort((a, b) => b.score.score - a.score.score),
    };
  } catch (error) {
    console.error("Error calculating landlord RentTrust stats:", error);
    return getEmptyLandlordStats();
  }
}

function getEmptyLandlordStats(): LandlordRentTrustStats {
  return {
    averageTenantScore: 0,
    totalTenants: 0,
    tenantsWithGoodScore: 0,
    tenantsAtRisk: 0,
    collectionRate: 0,
    tenantScores: [],
  };
}
