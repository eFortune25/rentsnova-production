-- =====================================================
-- PHASE 1 PAYMENT SYSTEM MIGRATION
-- Auto-generate payments + Proof upload + Approval workflow
-- =====================================================

-- Step 1: Add new columns to payments table
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS month VARCHAR(7),  -- "YYYY-MM"
  ADD COLUMN IF NOT EXISTS days_late INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES profiles(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'MANUAL'; -- 'MANUAL' or 'AUTO_GENERATED'

-- Step 2: Update status constraint to include new values
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE payments ADD CONSTRAINT payments_status_check
  CHECK (status IN (
    -- Old statuses (keep for backward compatibility)
    'pending', 'paid', 'partial', 'overdue', 'cancelled',
    -- New statuses
    'UPCOMING', 'DUE', 'LATE', 'PENDING', 'PAID', 'REJECTED'
  ));

-- Step 3: Create payment_proofs table
CREATE TABLE IF NOT EXISTS payment_proofs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,
  file_type VARCHAR(50), -- "image/jpeg", "image/png", "application/pdf"
  file_size INTEGER, -- in bytes
  payment_method VARCHAR(100), -- "MTN Mobile Money", "Orange Money", "Bank Transfer", "Cash", etc.
  reference_number VARCHAR(255),
  payment_date DATE NOT NULL,
  comment TEXT,
  uploaded_by UUID NOT NULL REFERENCES profiles(id),
  uploaded_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_by UUID REFERENCES profiles(id),
  review_status VARCHAR(50) DEFAULT 'PENDING', -- "PENDING", "APPROVED", "REJECTED"
  review_comment TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Step 4: Add constraint for review_status
ALTER TABLE payment_proofs ADD CONSTRAINT payment_proofs_review_status_check
  CHECK (review_status IN ('PENDING', 'APPROVED', 'REJECTED'));

-- Step 5: Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_payments_month ON payments(month);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_source ON payments(source);
CREATE INDEX IF NOT EXISTS idx_payments_tenant_status ON payments(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_landlord_status ON payments(landlord_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_due_date ON payments(due_date);

CREATE INDEX IF NOT EXISTS idx_payment_proofs_payment_id ON payment_proofs(payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_review_status ON payment_proofs(review_status);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_uploaded_by ON payment_proofs(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_reviewed_by ON payment_proofs(reviewed_by);

-- Step 6: Mark all existing payments as MANUAL source
UPDATE payments SET source = 'MANUAL' WHERE source IS NULL;

-- Step 7: Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_payment_proofs_updated_at ON payment_proofs;
CREATE TRIGGER update_payment_proofs_updated_at
    BEFORE UPDATE ON payment_proofs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Step 8: Row Level Security (RLS) for payment_proofs

-- Enable RLS
ALTER TABLE payment_proofs ENABLE ROW LEVEL SECURITY;

-- Tenants can view proofs for their own payments
CREATE POLICY "Tenants can view their own payment proofs"
  ON payment_proofs
  FOR SELECT
  USING (
    uploaded_by = auth.uid()
    OR
    EXISTS (
      SELECT 1 FROM payments
      WHERE payments.id = payment_proofs.payment_id
      AND payments.tenant_id = auth.uid()
    )
  );

-- Tenants can upload proofs for their own payments
CREATE POLICY "Tenants can upload payment proofs"
  ON payment_proofs
  FOR INSERT
  WITH CHECK (
    uploaded_by = auth.uid()
    AND
    EXISTS (
      SELECT 1 FROM payments
      WHERE payments.id = payment_proofs.payment_id
      AND payments.tenant_id = auth.uid()
    )
  );

-- Landlords can view proofs for their properties
CREATE POLICY "Landlords can view payment proofs for their properties"
  ON payment_proofs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM payments
      WHERE payments.id = payment_proofs.payment_id
      AND payments.landlord_id = auth.uid()
    )
  );

-- Landlords can update (review) proofs for their properties
CREATE POLICY "Landlords can review payment proofs"
  ON payment_proofs
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM payments
      WHERE payments.id = payment_proofs.payment_id
      AND payments.landlord_id = auth.uid()
    )
  );

-- Step 9: Create storage bucket for payment proofs (run this via Supabase Dashboard or API)
-- Manual step: Create bucket named 'payment-proofs' with following settings:
-- - Public: false
-- - File size limit: 5MB
-- - Allowed MIME types: image/jpeg, image/png, image/jpg, application/pdf

-- Step 10: Storage policies for payment-proofs bucket
-- Run these in Supabase Dashboard > Storage > payment-proofs > Policies:

-- Policy 1: Tenants can upload to their own folder
-- CREATE POLICY "Tenants can upload payment proofs"
-- ON storage.objects FOR INSERT
-- WITH CHECK (
--   bucket_id = 'payment-proofs'
--   AND auth.uid()::text = (storage.foldername(name))[1]
-- );

-- Policy 2: Tenants can view their own proofs
-- CREATE POLICY "Tenants can view their payment proofs"
-- ON storage.objects FOR SELECT
-- USING (
--   bucket_id = 'payment-proofs'
--   AND auth.uid()::text = (storage.foldername(name))[1]
-- );

-- Policy 3: Landlords can view proofs from their tenants
-- CREATE POLICY "Landlords can view tenant payment proofs"
-- ON storage.objects FOR SELECT
-- USING (
--   bucket_id = 'payment-proofs'
--   AND EXISTS (
--     SELECT 1 FROM leases
--     WHERE leases.landlord_id = auth.uid()
--     AND leases.tenant_id::text = (storage.foldername(name))[1]
--   )
-- );

-- Step 11: Create helper function to calculate days late
CREATE OR REPLACE FUNCTION calculate_days_late(due_date DATE, paid_date DATE)
RETURNS INTEGER AS $$
BEGIN
  IF paid_date IS NULL THEN
    -- Not yet paid, calculate from today
    RETURN GREATEST(0, EXTRACT(DAY FROM (CURRENT_DATE - due_date))::INTEGER);
  ELSE
    -- Already paid, calculate from paid date
    RETURN GREATEST(0, EXTRACT(DAY FROM (paid_date - due_date))::INTEGER);
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Step 12: Create function to update payment statuses (for cron job)
CREATE OR REPLACE FUNCTION update_payment_statuses()
RETURNS void AS $$
BEGIN
  -- Update UPCOMING to DUE when due_date is today
  UPDATE payments
  SET status = 'DUE'
  WHERE status = 'UPCOMING'
    AND due_date = CURRENT_DATE;

  -- Update DUE and UPCOMING to LATE when past due_date and not paid/pending
  UPDATE payments
  SET
    status = 'LATE',
    days_late = EXTRACT(DAY FROM (CURRENT_DATE - due_date))::INTEGER
  WHERE status IN ('UPCOMING', 'DUE')
    AND due_date < CURRENT_DATE;

  -- Update days_late for existing LATE payments
  UPDATE payments
  SET days_late = EXTRACT(DAY FROM (CURRENT_DATE - due_date))::INTEGER
  WHERE status = 'LATE';
END;
$$ LANGUAGE plpgsql;

-- Step 13: Add comments for documentation
COMMENT ON TABLE payment_proofs IS 'Stores uploaded payment proofs from tenants for landlord verification';
COMMENT ON COLUMN payments.month IS 'Payment month in YYYY-MM format for easy filtering';
COMMENT ON COLUMN payments.days_late IS 'Number of days payment is late (0 if on time)';
COMMENT ON COLUMN payments.source IS 'AUTO_GENERATED from lease or MANUAL by landlord';
COMMENT ON COLUMN payment_proofs.review_status IS 'PENDING, APPROVED, or REJECTED by landlord';

-- =====================================================
-- MIGRATION COMPLETE
-- Next steps:
-- 1. Run this SQL in Supabase SQL Editor
-- 2. Create 'payment-proofs' storage bucket in Supabase Dashboard
-- 3. Add storage policies as commented above
-- 4. Test with sample data
-- =====================================================
