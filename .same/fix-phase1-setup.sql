-- ============================================================================
-- PHASE 1 PAYMENT SYSTEM - FIX SCRIPT
-- ============================================================================
-- This script completes the Phase 1 setup by:
-- 1. Recreating payment_proofs table with correct structure
-- 2. Adding missing columns to payments table
-- 3. Creating storage bucket
-- 4. Adding missing storage policy
-- ============================================================================

-- ============================================================================
-- STEP 1: Fix payment_proofs table
-- ============================================================================

-- Drop old table (safe since it has 0 rows)
DROP TABLE IF EXISTS public.payment_proofs CASCADE;

-- Create new Phase 1 payment_proofs table (7 columns only)
CREATE TABLE public.payment_proofs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    file_url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    notes TEXT,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for payment_proofs
CREATE POLICY "Tenants can insert payment proofs"
ON public.payment_proofs
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = uploaded_by
    AND EXISTS (
        SELECT 1 FROM payments p
        JOIN leases l ON p.lease_id = l.id
        WHERE p.id = payment_proofs.payment_id
        AND l.tenant_id = auth.uid()
    )
);

CREATE POLICY "Tenants can view own payment proofs"
ON public.payment_proofs
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM payments p
        JOIN leases l ON p.lease_id = l.id
        WHERE p.id = payment_proofs.payment_id
        AND l.tenant_id = auth.uid()
    )
);

CREATE POLICY "Landlords can view property payment proofs"
ON public.payment_proofs
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM payments p
        JOIN leases l ON p.lease_id = l.id
        JOIN units u ON l.unit_id = u.id
        JOIN properties prop ON u.property_id = prop.id
        WHERE p.id = payment_proofs.payment_id
        AND prop.landlord_id = auth.uid()
    )
);

CREATE POLICY "Admins can manage all payment proofs"
ON public.payment_proofs
FOR ALL
TO authenticated
USING (
    (auth.jwt() ->> 'role') = 'admin'
    OR (auth.jwt() ->> 'user_role') = 'admin'
);

-- Create index for better performance
CREATE INDEX idx_payment_proofs_payment_id ON public.payment_proofs(payment_id);
CREATE INDEX idx_payment_proofs_uploaded_by ON public.payment_proofs(uploaded_by);


-- ============================================================================
-- STEP 2: Add missing columns to payments table
-- ============================================================================

-- Add proof_count column
ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS proof_count INTEGER DEFAULT 0;

-- Add last_proof_uploaded_at column
ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS last_proof_uploaded_at TIMESTAMPTZ;

-- Add reviewed_by column
ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users(id);

-- Add reviewed_at column
ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- Note: rejection_reason already exists, so we skip it


-- ============================================================================
-- STEP 3: Update payment status constraint
-- ============================================================================

-- Drop old constraint if exists
ALTER TABLE public.payments
DROP CONSTRAINT IF EXISTS payments_status_check;

-- Add new constraint with Phase 1 statuses
ALTER TABLE public.payments
ADD CONSTRAINT payments_status_check
CHECK (status IN ('pending', 'paid', 'overdue', 'cancelled', 'proof_uploaded', 'approved', 'rejected'));


-- ============================================================================
-- STEP 4: Create trigger to update proof_count
-- ============================================================================

-- Function to update proof count
CREATE OR REPLACE FUNCTION update_payment_proof_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE payments
        SET
            proof_count = proof_count + 1,
            last_proof_uploaded_at = NEW.uploaded_at,
            status = CASE
                WHEN status = 'pending' THEN 'proof_uploaded'
                ELSE status
            END
        WHERE id = NEW.payment_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE payments
        SET proof_count = GREATEST(0, proof_count - 1)
        WHERE id = OLD.payment_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
DROP TRIGGER IF EXISTS trigger_update_proof_count ON public.payment_proofs;
CREATE TRIGGER trigger_update_proof_count
AFTER INSERT OR DELETE ON public.payment_proofs
FOR EACH ROW
EXECUTE FUNCTION update_payment_proof_count();


-- ============================================================================
-- STEP 5: Create storage bucket for payment-proofs
-- ============================================================================

-- Insert storage bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'payment-proofs',
    'payment-proofs',
    false,
    10485760, -- 10MB
    ARRAY['image/jpeg', 'image/png', 'image/jpg', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;


-- ============================================================================
-- STEP 6: Add missing storage policy (admin policy)
-- ============================================================================

-- Drop existing admin policy if it exists
DROP POLICY IF EXISTS "Admins can manage all payment proofs" ON storage.objects;

-- Create admin policy for storage
CREATE POLICY "Admins can manage all payment proofs"
ON storage.objects
FOR ALL
TO authenticated
USING (
    bucket_id = 'payment-proofs'
    AND (
        (auth.jwt() ->> 'role') = 'admin'
        OR (auth.jwt() ->> 'user_role') = 'admin'
    )
)
WITH CHECK (
    bucket_id = 'payment-proofs'
    AND (
        (auth.jwt() ->> 'role') = 'admin'
        OR (auth.jwt() ->> 'user_role') = 'admin'
    )
);


-- ============================================================================
-- STEP 7: Create helper function for payment schedule generation
-- ============================================================================

-- Function to generate payment schedule for a lease
CREATE OR REPLACE FUNCTION generate_payment_schedule_for_lease(lease_id_param UUID)
RETURNS void AS $$
DECLARE
    lease_record RECORD;
    payment_date DATE;
    month_count INT := 0;
BEGIN
    -- Get lease details
    SELECT * INTO lease_record
    FROM leases
    WHERE id = lease_id_param;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Lease not found: %', lease_id_param;
    END IF;

    -- Generate monthly payments
    payment_date := lease_record.start_date;

    WHILE payment_date <= lease_record.end_date LOOP
        -- Insert payment record
        INSERT INTO payments (
            lease_id,
            amount,
            due_date,
            status,
            created_at
        ) VALUES (
            lease_id_param,
            lease_record.monthly_rent,
            payment_date,
            'pending',
            now()
        )
        ON CONFLICT DO NOTHING;

        -- Move to next month
        month_count := month_count + 1;
        payment_date := lease_record.start_date + (month_count || ' months')::interval;
    END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================
-- Run these after executing the fix script to confirm success

-- Should return 7
SELECT COUNT(*) as payment_proofs_columns
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'payment_proofs';

-- Should return 5
SELECT COUNT(*) as new_payment_columns
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'payments'
AND column_name IN ('proof_count', 'last_proof_uploaded_at', 'reviewed_by', 'reviewed_at', 'rejection_reason');

-- Should return 1 row
SELECT name, public, file_size_limit
FROM storage.buckets
WHERE name = 'payment-proofs';

-- Should return 4
SELECT COUNT(*) as storage_policies
FROM pg_policies
WHERE schemaname = 'storage'
AND tablename = 'objects'
AND policyname LIKE '%payment_proof%';

-- Should return 4
SELECT COUNT(*) as payment_proofs_policies
FROM pg_policies
WHERE schemaname = 'public'
AND tablename = 'payment_proofs';
