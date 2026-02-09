// =====================================================
// Payment Calculation Utilities
// =====================================================
// Helper functions for calculating payment metrics,
// late fees, and RentTrust Score (0-100)
// =====================================================

/**
 * Calculate days late for a payment
 * @param paidDate - Date payment was actually made (from receipt), or null if unpaid
 * @param dueDate - Due date for the payment
 * @param today - Current date (defaults to now)
 * @returns Number of days late (0 if on time or upcoming)
 */
export function calculateDaysLate(
  paidDate: string | null,
  dueDate: string,
  today: Date = new Date()
): number {
  const due = new Date(dueDate);

  if (paidDate) {
    // Payment made - calculate from actual payment date
    const paid = new Date(paidDate);
    const diffMs = paid.getTime() - due.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  }
  // Payment not yet made - calculate from today
  if (due > today) {
    return 0; // Upcoming payment
  }
  const diffMs = today.getTime() - due.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

/**
 * Calculate late fee based on days late
 * @param daysLate - Number of days late
 * @param dailyLateFeeAmount - Daily late fee amount from lease
 * @returns Total late fee amount
 */
export function calculateLateFee(
  daysLate: number,
  dailyLateFeeAmount: number
): number {
  return daysLate * dailyLateFeeAmount;
}

/**
 * Determine payment ledger status
 */
export type LedgerStatus =
  | 'Upcoming'
  | 'Pending review'
  | 'Under Review'
  | 'Paid on Time'
  | 'Paid on time'
  | 'Paid Late'
  | 'Paid late'
  | 'Overdue'
  | 'Rejected';

export interface PaymentForStatus {
  paid_date: string | null;
  amount_paid: number | null;
  due_date: string;
  review_status: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  approved_at?: string | null;
}

/**
 * Determine the status of a payment for the ledger
 * @param payment - Payment data
 * @param today - Current date
 * @returns Ledger status
 */
export function determineLedgerStatus(
  payment: PaymentForStatus,
  today: Date = new Date()
): LedgerStatus {
  const dueDate = new Date(payment.due_date);

  // Approved payments
  if (payment.paid_date && payment.amount_paid && payment.review_status === 'APPROVED') {
    const daysLate = calculateDaysLate(payment.paid_date, payment.due_date, today);
    return daysLate === 0 ? 'Paid on time' : 'Paid late';
  }

  // Rejected proof
  if (payment.review_status === 'REJECTED') {
    return 'Rejected';
  }

  // Pending review
  if (payment.review_status === 'PENDING') {
    return 'Pending review';
  }

  // Future obligations
  if (dueDate > today) {
    return 'Upcoming';
  }

  // Overdue
  return 'Overdue';
}

/**
 * Get color classes for a ledger status
 */
export function getStatusColorClasses(status: LedgerStatus): {
  background: string;
  text: string;
  border: string;
} {
  const colorMap: Record<string, { background: string; text: string; border: string }> = {
    'Upcoming': {
      background: 'bg-gray-100',
      text: 'text-gray-700',
      border: 'border-gray-300',
    },
    'Pending review': {
      background: 'bg-yellow-100',
      text: 'text-yellow-800',
      border: 'border-yellow-300',
    },
    'Under Review': {
      background: 'bg-yellow-100',
      text: 'text-yellow-800',
      border: 'border-yellow-300',
    },
    'Paid on time': {
      background: 'bg-green-100',
      text: 'text-green-800',
      border: 'border-green-300',
    },
    'Paid on Time': {
      background: 'bg-green-100',
      text: 'text-green-800',
      border: 'border-green-300',
    },
    'Paid late': {
      background: 'bg-orange-100',
      text: 'text-orange-800',
      border: 'border-orange-300',
    },
    'Paid Late': {
      background: 'bg-orange-100',
      text: 'text-orange-800',
      border: 'border-orange-300',
    },
    'Overdue': {
      background: 'bg-red-100',
      text: 'text-red-800',
      border: 'border-red-300',
    },
    'Rejected': {
      background: 'bg-red-200',
      text: 'text-red-900',
      border: 'border-red-400',
    },
  };

  return colorMap[status] || colorMap.Upcoming;
}

/**
 * Calculate RentTrust Score (0-100) based on payment history
 * @param payments - Array of payment data with status
 * @returns Score from 0 to 100
 */
export interface PaymentForScore {
  status: LedgerStatus;
  days_late: number;
  due_date: string;
}

export function calculateRentTrustScore(payments: PaymentForScore[]): {
  score: number;
  onTimeCount: number;
  lateCount: number;
  rejectedCount: number;
  totalDaysLate: number;
  consecutiveOnTime: number;
} {
  let score = 100;
  let consecutiveOnTime = 0;
  let onTimeCount = 0;
  let lateCount = 0;
  let rejectedCount = 0;
  let totalDaysLate = 0;

  // Sort by due date (oldest first)
  const sortedPayments = [...payments].sort((a, b) =>
    new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
  );

  for (const payment of sortedPayments) {
    switch (payment.status) {
      case 'Paid late':
        lateCount++;
        totalDaysLate += payment.days_late;
        // Deduct points based on how late (max 20 points per payment)
        score -= Math.min(20, payment.days_late * 2);
        consecutiveOnTime = 0; // Break streak
        break;

      case 'Overdue':
        // Heavy penalty for overdue payments
        score -= 15;
        consecutiveOnTime = 0;
        break;

      case 'Rejected':
        rejectedCount++;
        // Penalty for rejected proof (less than overdue)
        score -= 5;
        consecutiveOnTime = 0;
        break;

      case 'Paid on time':
        onTimeCount++;
        consecutiveOnTime++;
        // Bonus for consecutive on-time payments (every 3 months)
        if (consecutiveOnTime % 3 === 0) {
          score += 5;
        }
        break;

      // 'Upcoming' and 'Pending review' don't affect score
      case 'Upcoming':
      case 'Pending review':
        break;
    }
  }

  // Clamp score between 0 and 100
  const finalScore = Math.max(0, Math.min(100, Math.round(score)));

  return {
    score: finalScore,
    onTimeCount,
    lateCount,
    rejectedCount,
    totalDaysLate,
    consecutiveOnTime,
  };
}

/**
 * Get score category label
 */
export function getScoreCategory(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Good';
  if (score >= 60) return 'Fair';
  if (score >= 40) return 'Poor';
  return 'Very Poor';
}

/**
 * Get score category color
 */
export function getScoreCategoryColor(score: number): string {
  if (score >= 90) return 'text-green-600';
  if (score >= 75) return 'text-blue-600';
  if (score >= 60) return 'text-yellow-600';
  if (score >= 40) return 'text-orange-600';
  return 'text-red-600';
}
