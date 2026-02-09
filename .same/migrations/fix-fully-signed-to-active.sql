-- ============================================
-- FIX: Update FULLY_SIGNED leases to active
-- Run this in Supabase SQL Editor
-- ============================================

-- Update all FULLY_SIGNED leases to active
UPDATE public.leases
SET status = 'active', updated_at = NOW()
WHERE status = 'FULLY_SIGNED';

-- Also update any TENANT_SIGNED leases where landlord has also signed
UPDATE public.leases
SET status = 'active', updated_at = NOW()
WHERE status = 'TENANT_SIGNED'
  AND landlord_signed_at IS NOT NULL;

-- Verify the update
SELECT id, status, tenant_signed_at, landlord_signed_at
FROM public.leases
WHERE tenant_signed_at IS NOT NULL AND landlord_signed_at IS NOT NULL;

SELECT 'Leases updated to active status' AS result;
