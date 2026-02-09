# Shared Rent Ledger - Technical Specification

## 1. Overview

**Component:** `SharedRentLedger.tsx`

**Purpose:** Display a single, unified rent payment ledger per lease, visible to both tenant and landlord with identical data.

**Layout:**
- **Desktop:** Table format
- **Mobile:** Card format

---

## 2. Data Model

### Ledger Row (per monthly obligation)

```typescript
interface RentLedgerRow {
  // Core fields
  period: string;              // "YYYY-MM" e.g. "2026-03"
  due_date: string;            // "YYYY-MM-DD"
  rent_amount: number;         // e.g. 75000
  currency: string;            // ISO code e.g. "XAF"

  // Tenant-entered (from payment_proofs)
  paid_date: string | null;    // "YYYY-MM-DD" or null
  amount_paid: number | null;  // e.g. 75000 or null

  // System-calculated (read-only)
  days_late: number;           // Calculated based on rules
  late_fee: number;            // days_late × lease.daily_late_fee_amount

  // Single source of truth
  status: LedgerStatus;        // See status enum below

  // Internal IDs (not displayed)
  payment_id: string;          // UUID
  lease_id: string;            // UUID
}

type LedgerStatus =
  | 'Upcoming'           // Due date in future
  | 'Pending review'     // Proof uploaded, waiting landlord review
  | 'Paid on time'       // Approved, days_late = 0
  | 'Paid late'          // Approved, days_late > 0
  | 'Overdue'            // Past due, no proof uploaded
  | 'Rejected';          // Proof rejected by landlord
```

---

## 3. Column Specifications (Exact Order)

| # | Column | Display Format | Rules |
|---|--------|---------------|-------|
| 1 | **Period** | `MMM YYYY` (e.g. "Mar 2026") | Display format for UI, store as YYYY-MM in DB |
| 2 | **Due Date** | `MMM DD, YYYY` (e.g. "Mar 24, 2026") | Date format locale-aware |
| 3 | **Rent Amount** | `75,000 XAF` | Always show amount + currency code (no headers with currency) |
| 4 | **Paid Date** | `MMM DD, YYYY` or `—` | Tenant-entered from receipt. Show `—` if null |
| 5 | **Amount Paid** | `75,000 XAF` or `—` | Tenant-entered. Show `—` if null |
| 6 | **Days Late** | `0`, `5`, `—` | If paid: `max(0, paid_date − due_date)`. If unpaid: `max(0, today − due_date)`. Show `—` if Upcoming |
| 7 | **Late Fee** | `0 XAF`, `5,000 XAF`, `—` | `days_late × daily_late_fee_amount`. Always show currency. Show `—` if Upcoming |
| 8 | **Status** | Badge/Chip | Single column. Color-coded badge (see status colors below) |

---

## 4. Status Rules & Colors

### Status Determination Logic

```typescript
function determineStatus(row: RentLedgerRow, today: Date): LedgerStatus {
  const dueDate = new Date(row.due_date);

  // Approved payments
  if (row.paid_date && row.amount_paid && row.approved_at) {
    return row.days_late === 0 ? 'Paid on time' : 'Paid late';
  }

  // Rejected proof
  if (row.review_status === 'REJECTED') {
    return 'Rejected';
  }

  // Pending review
  if (row.review_status === 'PENDING') {
    return 'Pending review';
  }

  // Future obligations
  if (dueDate > today) {
    return 'Upcoming';
  }

  // Overdue
  return 'Overdue';
}
```

### Status Colors (TailwindCSS)

| Status | Background | Text | Border |
|--------|-----------|------|--------|
| **Upcoming** | `bg-gray-100` | `text-gray-700` | `border-gray-300` |
| **Pending review** | `bg-yellow-100` | `text-yellow-800` | `border-yellow-300` |
| **Paid on time** | `bg-green-100` | `text-green-800` | `border-green-300` |
| **Paid late** | `bg-orange-100` | `text-orange-800` | `border-orange-300` |
| **Overdue** | `bg-red-100` | `text-red-800` | `border-red-300` |
| **Rejected** | `bg-red-200` | `text-red-900` | `border-red-400` |

---

## 5. Days Late Calculation

### Rules (No Grace Days)

```typescript
function calculateDaysLate(
  paid_date: string | null,
  due_date: string,
  today: Date
): number {
  if (paid_date) {
    // Payment approved - calculate from receipt date
    const paid = new Date(paid_date);
    const due = new Date(due_date);
    return Math.max(0, Math.floor((paid.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)));
  } else {
    // Payment not yet made - calculate to today
    const due = new Date(due_date);
    if (due > today) {
      return 0; // Upcoming
    }
    return Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  }
}
```

---

## 6. Late Fee Calculation

```typescript
function calculateLateFee(
  days_late: number,
  daily_late_fee_amount: number
): number {
  return days_late * daily_late_fee_amount;
}
```

**Display:** Always show with currency code, e.g. `5,000 XAF`

---

## 7. Currency Display Rules

### ✅ DO:
- Show currency code next to every amount: `75,000 XAF`
- Group totals by currency: "Paid this month: 150,000 XAF, 50,000 NGN"
- Format numbers with locale-aware thousand separators

### ❌ DON'T:
- Put currency in column headers: ❌ "Rent Amount (XAF)"
- Mix currencies in totals: ❌ "Total: 225,000" (mixing XAF + NGN)
- Show currency symbols: ❌ Use "XAF" not "FCFA"

---

## 8. Desktop Layout (Table)

```tsx
<table className="w-full">
  <thead>
    <tr>
      <th>Period</th>
      <th>Due Date</th>
      <th>Rent Amount</th>
      <th>Paid Date</th>
      <th>Amount Paid</th>
      <th>Days Late</th>
      <th>Late Fee</th>
      <th>Status</th>
    </tr>
  </thead>
  <tbody>
    {rows.map(row => (
      <tr key={row.payment_id}>
        <td>{formatPeriod(row.period)}</td>
        <td>{formatDate(row.due_date)}</td>
        <td>{formatCurrency(row.rent_amount, row.currency)}</td>
        <td>{row.paid_date ? formatDate(row.paid_date) : '—'}</td>
        <td>{row.amount_paid ? formatCurrency(row.amount_paid, row.currency) : '—'}</td>
        <td>{row.days_late > 0 ? row.days_late : '—'}</td>
        <td>{row.late_fee > 0 ? formatCurrency(row.late_fee, row.currency) : '—'}</td>
        <td><StatusBadge status={row.status} /></td>
      </tr>
    ))}
  </tbody>
</table>
```

---

## 9. Mobile Layout (Cards)

```tsx
<div className="space-y-4">
  {rows.map(row => (
    <Card key={row.payment_id}>
      <CardHeader>
        <div className="flex justify-between items-center">
          <h3>{formatPeriod(row.period)}</h3>
          <StatusBadge status={row.status} />
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <Row label="Due Date" value={formatDate(row.due_date)} />
          <Row label="Rent Amount" value={formatCurrency(row.rent_amount, row.currency)} />
          <Row label="Paid Date" value={row.paid_date ? formatDate(row.paid_date) : '—'} />
          <Row label="Amount Paid" value={row.amount_paid ? formatCurrency(row.amount_paid, row.currency) : '—'} />
          <Row label="Days Late" value={row.days_late > 0 ? row.days_late : '—'} />
          <Row label="Late Fee" value={row.late_fee > 0 ? formatCurrency(row.late_fee, row.currency) : '—'} />
        </div>
      </CardContent>
    </Card>
  ))}
</div>
```

---

## 10. Database Query (Single Source of Truth)

```sql
-- Shared Rent Ledger Query (same for tenant and landlord)
SELECT
  p.id as payment_id,
  p.lease_id,
  p.month as period,
  p.due_date,
  p.amount as rent_amount,
  l.currency,
  l.daily_late_fee_amount,

  -- Tenant-entered fields from payment_proofs
  pp.paid_date,
  pp.amount_paid,
  pp.review_status,
  pp.reviewed_at as approved_at,

  -- System-calculated (will be computed in application)
  -- days_late: calculated based on paid_date or today
  -- late_fee: days_late × daily_late_fee_amount
  -- status: determined by business logic

  p.created_at
FROM payments p
JOIN leases l ON l.id = p.lease_id
LEFT JOIN payment_proofs pp ON pp.payment_id = p.id
WHERE p.lease_id = $1
ORDER BY p.due_date DESC;
```

**Important:**
- `days_late`, `late_fee`, and `status` are **calculated in the application layer**, not stored in DB
- This ensures they're always accurate and consistent

---

## 11. RLS Security

```sql
-- Tenants can view ledger for their leases
CREATE POLICY "Tenants can view rent ledger"
  ON payments FOR SELECT
  TO authenticated
  USING (tenant_id = auth.uid());

-- Landlords can view ledger for their leases
CREATE POLICY "Landlords can view rent ledger"
  ON payments FOR SELECT
  TO authenticated
  USING (landlord_id = auth.uid());
```

**Result:** Tenant and landlord see **identical data** for the same lease.

---

## 12. Integration Points

### Calendar Colors (driven by Status)

```typescript
const calendarColorMap: Record<LedgerStatus, string> = {
  'Upcoming': 'bg-gray-200',
  'Pending review': 'bg-yellow-300',
  'Paid on time': 'bg-green-400',
  'Paid late': 'bg-orange-400',
  'Overdue': 'bg-red-500',
  'Rejected': 'bg-red-600',
};
```

### KPIs (grouped by currency)

```typescript
interface KPIs {
  collected_this_month: { [currency: string]: number };  // { "XAF": 150000, "NGN": 50000 }
  pending_payments: { [currency: string]: number };
  overdue_payments: { [currency: string]: number };
  late_fees_to_date: { [currency: string]: number };
}
```

### RentTrust Score (driven by Status)

```typescript
function calculateRentTrustScore(ledgerRows: RentLedgerRow[]): number {
  let score = 100;
  let consecutiveOnTime = 0;

  for (const row of ledgerRows) {
    if (row.status === 'Paid late') {
      score -= Math.min(20, row.days_late * 2);
    }
    if (row.status === 'Overdue') {
      score -= 15;
    }
    if (row.status === 'Rejected') {
      score -= 5;
    }
    if (row.status === 'Paid on time') {
      consecutiveOnTime++;
      if (consecutiveOnTime % 3 === 0) {
        score += 5; // Bonus for 3 consecutive on-time payments
      }
    } else {
      consecutiveOnTime = 0;
    }
  }

  return Math.max(0, Math.min(100, score)); // Clamp 0-100
}
```

---

## 13. Empty State

**When no payments exist:**

```tsx
<div className="text-center p-8 text-muted-foreground">
  <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
  <p>No rent payments recorded yet.</p>
  <p className="text-sm">Payments will appear here once the lease is active.</p>
</div>
```

---

## 14. Accessibility

- ✅ Table headers use `<th>` with `scope="col"`
- ✅ Status badges have `aria-label` for screen readers
- ✅ Currency codes announced by screen readers
- ✅ Keyboard navigation support
- ✅ High contrast mode support

---

## 15. Testing Scenarios

### Test Case 1: Paid on Time
- Due date: 2026-03-24
- Paid date: 2026-03-24
- **Expected:** Status = "Paid on time", Days Late = 0, Late Fee = 0 XAF

### Test Case 2: Paid Late
- Due date: 2026-03-24
- Paid date: 2026-03-29
- Daily late fee: 1,000 XAF
- **Expected:** Status = "Paid late", Days Late = 5, Late Fee = 5,000 XAF

### Test Case 3: Overdue
- Due date: 2026-03-24
- Today: 2026-04-10
- No payment
- **Expected:** Status = "Overdue", Days Late = 17, Late Fee = 17,000 XAF

### Test Case 4: Pending Review
- Proof uploaded, not yet reviewed
- **Expected:** Status = "Pending review"

### Test Case 5: Rejected
- Proof rejected by landlord
- **Expected:** Status = "Rejected"

### Test Case 6: Upcoming
- Due date: 2026-12-24
- Today: 2026-03-15
- **Expected:** Status = "Upcoming", Days Late = —, Late Fee = —

---

## 16. Implementation Checklist

- [ ] Create `RentLedgerRow` TypeScript interface
- [ ] Create `getLedgerForLease(leaseId)` service function
- [ ] Implement `calculateDaysLate()` helper
- [ ] Implement `calculateLateFee()` helper
- [ ] Implement `determineStatus()` helper
- [ ] Create `SharedRentLedger` component (desktop table)
- [ ] Create mobile card layout (responsive)
- [ ] Create `StatusBadge` component with colors
- [ ] Format currency with locale-aware separators
- [ ] Format dates with locale-aware formatting
- [ ] Add to Tenant Payments page
- [ ] Add to Landlord Payments page
- [ ] Test with multi-currency leases
- [ ] Test on mobile devices
- [ ] Verify tenant and landlord see identical data

---

**Status: READY FOR IMPLEMENTATION** 🚀
