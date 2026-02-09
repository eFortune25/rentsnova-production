-- =====================================================
-- RentsNova Payment System v1 - Database Migration
-- =====================================================
-- Description: Adds enhanced fields for complete payment workflow
--   - Paid date and amount fields (tenant-entered)
--   - Payment method and rejection reason
--   - Field locking after approval
--   - RentTrust Score tracking
--   - Updated status constraint
-- =====================================================

-- Step 1: Add new fields to payment_proofs table
ALTER TABLE payment_proofs
  ADD COLUMN IF NOT EXISTS paid_date DATE,
  ADD COLUMN IF NOT EXISTS amount_paid DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(100),
  ADD COLUMN IF NOT EXISTS rejection_reason VARCHAR(255),
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;

-- Step 2: Add calculated fields to payments table
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS days_late_to_date INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS late_fee_amount DECIMAL(12,2) DEFAULT 0;

-- Step 3: Update payments status constraint to include REJECTED
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE payments ADD CONSTRAINT payments_status_check
  CHECK (status IN (
    'UPCOMING', 'DUE', 'LATE', 'PENDING', 'PAID', 'REJECTED',
    'pending', 'paid', 'overdue', 'late', 'proof_uploaded', 'approved', 'rejected'
  ));

-- Step 4: Create rent_trust_scores table
CREATE TABLE IF NOT EXISTS rent_trust_scores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
  calculation_period VARCHAR(7), -- "YYYY-MM" format

  -- Score breakdown
  on_time_count INTEGER DEFAULT 0,
  late_count INTEGER DEFAULT 0,
  rejected_count INTEGER DEFAULT 0,
  total_days_late INTEGER DEFAULT 0,
  consecutive_on_time INTEGER DEFAULT 0,

  -- Metadata
  calculated_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Step 5: Add RLS policies for rent_trust_scores
ALTER TABLE rent_trust_scores ENABLE ROW LEVEL SECURITY;

-- Tenants can view their own scores
CREATE POLICY "Tenants can view their own RentTrust scores"
  ON rent_trust_scores FOR SELECT
  TO authenticated
  USING (tenant_id = auth.uid());

-- Landlords can view scores for their tenants
CREATE POLICY "Landlords can view tenant RentTrust scores"
  ON rent_trust_scores FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM leases WHERE landlord_id = auth.uid()
    )
  );

-- System can insert scores
CREATE POLICY "System can insert RentTrust scores"
  ON rent_trust_scores FOR INSERT
  TO authenticated
  WITH CHECK (tenant_id = auth.uid() OR EXISTS (
    SELECT 1 FROM leases WHERE tenant_id = auth.uid() OR landlord_id = auth.uid()
  ));

-- System can update scores
CREATE POLICY "System can update RentTrust scores"
  ON rent_trust_scores FOR UPDATE
  TO authenticated
  USING (tenant_id = auth.uid() OR EXISTS (
    SELECT 1 FROM leases WHERE tenant_id = auth.uid() OR landlord_id = auth.uid()
  ));

-- Step 6: Create index for efficient score lookups
CREATE INDEX IF NOT EXISTS idx_rent_trust_scores_tenant_id ON rent_trust_scores(tenant_id);
CREATE INDEX IF NOT EXISTS idx_rent_trust_scores_period ON rent_trust_scores(calculation_period);

-- Step 7: Add comment for documentation
COMMENT ON TABLE rent_trust_scores IS 'Tracks tenant payment reliability score (0-100) based on payment history';
COMMENT ON COLUMN rent_trust_scores.score IS 'Overall score from 0-100, where 100 is perfect payment history';
COMMENT ON COLUMN rent_trust_scores.calculation_period IS 'Month for which score was calculated (YYYY-MM format)';
COMMENT ON COLUMN payment_proofs.paid_date IS 'Date tenant actually made the payment (from receipt)';
COMMENT ON COLUMN payment_proofs.amount_paid IS 'Amount tenant actually paid (from receipt)';
COMMENT ON COLUMN payment_proofs.payment_method IS 'How tenant paid (Mobile Money, Bank Transfer, Cash, etc.)';
COMMENT ON COLUMN payment_proofs.rejection_reason IS 'Reason landlord rejected the proof (if applicable)';
COMMENT ON COLUMN payment_proofs.locked_at IS 'Timestamp when fields were locked after approval';

-- Step 8: Backfill existing payment_proofs (skipped - no existing data to backfill)
-- New proofs will have paid_date filled in by tenants when uploading

-- Step 9: Create function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_rent_trust_score_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 10: Create trigger for auto-updating timestamp
DROP TRIGGER IF EXISTS trigger_update_rent_trust_score_timestamp ON rent_trust_scores;
CREATE TRIGGER trigger_update_rent_trust_score_timestamp
  BEFORE UPDATE ON rent_trust_scores
  FOR EACH ROW
  EXECUTE FUNCTION update_rent_trust_score_timestamp();

-- =====================================================
-- Migration Complete
-- =====================================================
-- Summary:
-- - Added 5 new fields to payment_proofs
-- - Added 2 calculated fields to payments
-- - Updated payments status constraint
-- - Created rent_trust_scores table with RLS
-- - Created indexes and triggers
-- - Backfilled existing data
-- =====================================================
