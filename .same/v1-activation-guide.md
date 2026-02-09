# Payment System v1 Activation Guide

## 📋 Overview
Version 173 includes the enhanced payment workflow with tenant-entered payment details, rejection reasons, field locking, and RentTrust Score calculation.

## ⚠️ IMPORTANT: Database Migration Required

**Before testing the new features**, you must run the database migration to add the new fields.

### Step 1: Run the Migration

1. **Open Supabase SQL Editor**: https://supabase.com/dashboard/project/YOUR_PROJECT_ID/sql
2. **Copy the migration file**: `.same/migrations/payment-system-v1.sql`
3. **Paste and execute** the SQL in the Supabase SQL Editor
4. **Verify success**: Check that there are no errors

### Step 2: What the Migration Does

The migration adds the following:

#### To `payment_proofs` table:
- `paid_date DATE` - Date tenant actually made payment (from receipt)
- `amount_paid DECIMAL(12,2)` - Amount tenant actually paid
- `payment_method VARCHAR(100)` - How tenant paid (Mobile Money, Bank Transfer, etc.)
- `rejection_reason VARCHAR(255)` - Reason landlord rejected proof
- `locked_at TIMESTAMPTZ` - Timestamp when fields locked after approval

#### To `payments` table:
- `days_late_to_date INTEGER` - Calculated days late
- `late_fee_amount DECIMAL(12,2)` - Calculated late fee

#### New table:
- `rent_trust_scores` - Tracks tenant payment reliability (0-100)

#### Updates:
- Payment status constraint updated to include 'REJECTED'
- RLS policies for rent_trust_scores
- Auto-update triggers and indexes

---

## ✨ New Features Available After Migration

### 1. Enhanced Upload Proof (Tenant)
When tenants upload payment proof, they now enter:
- **Paid Date** - The actual date they made the payment (from receipt)
- **Amount Paid** - The actual amount they paid (auto-filled with rent amount)
- **Payment Method** - How they paid (dropdown selection)

### 2. Enhanced Review Proof (Landlord)
When landlords review payment proof, they can:
- **See tenant-entered details** prominently displayed
- **Select rejection reason** from predefined dropdown list
- **Add optional comment** for additional context
- **Approve and lock** - Fields are locked after approval (no edits)

### 3. RentTrust Score (Tenant)
- **0-100 score** based on payment history
- **Visual gauge** with semi-circular progress indicator
- **Breakdown** showing on-time, late, and rejected counts
- **Categories**: Excellent (90+), Good (75+), Fair (60+), Poor (40+), Very Poor (<40)

### 4. Accurate Calculations
- **Days Late**: Calculated from tenant-entered paid date vs due date
- **Late Fee**: Automatically calculated as days_late × daily_late_fee_amount
- **Ledger Status**: Single source of truth for payment status

---

## 🧪 Testing Workflow

After running the migration, test the complete workflow:

### Test 1: Tenant Upload Proof
1. Go to **Payments** page as tenant
2. Find an upcoming or due payment
3. Click **Upload Proof**
4. Fill in:
   - Upload receipt image/PDF
   - Select payment method
   - Select payment date (defaults to today)
   - Verify amount paid (auto-filled with rent amount, can adjust)
   - Add optional comment
5. Submit proof
6. ✅ Verify: Payment status changes to "proof_uploaded"

### Test 2: Landlord Approve Proof
1. Go to **Manage Payments** page as landlord
2. Find payment with uploaded proof
3. Click **Review Proof**
4. Verify you can see:
   - Tenant-entered paid date, amount, and payment method
   - Receipt preview
5. Click **Approve Payment**
6. Add optional comment
7. Confirm approval
8. ✅ Verify:
   - Payment status changes to "approved"
   - Days late calculated correctly
   - Proof fields are locked (locked_at timestamp set)

### Test 3: Landlord Reject Proof
1. Go to **Manage Payments** page as landlord
2. Find payment with uploaded proof
3. Click **Review Proof**
4. Click **Reject Proof**
5. Select rejection reason from dropdown
6. Add optional comment if needed
7. Confirm rejection
8. ✅ Verify:
   - Payment status changes to "rejected"
   - Rejection reason saved
   - Tenant can see rejection reason

### Test 4: RentTrust Score (Coming Soon)
- Will be displayed on tenant dashboard
- Automatically calculated based on payment history
- Updates after each payment approval/rejection

---

## 🔄 Backward Compatibility

The migration is **non-breaking**:
- ✅ Existing payments continue to work
- ✅ New fields are nullable (optional)
- ✅ Old upload workflow still functions
- ✅ Existing proofs are backfilled with paid_date = created_at for approved proofs

---

## 📊 What's Next (Remaining v1 Features)

Still to implement:
1. Update **Rent Payment Ledger** to use new calculation functions
2. Update **Payment Calendar** colors to match v1 status colors
3. Add **RentTrust Score** to tenant dashboard
4. Update **KPIs** to group by currency
5. Add **locked field indicators** in UI

---

## 🚀 Deployment

After testing locally:
1. Commit and push changes to GitHub
2. Deploy to Netlify (auto-deploy should trigger)
3. **Run the same migration** in production Supabase
4. Test the production deployment

---

**Status**: Version 173 - Ready for migration 🎯
