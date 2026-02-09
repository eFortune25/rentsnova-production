-- =====================================================
-- FIX: Add NOT NULL constraints to payments table
-- Ensures tenant_id, landlord_id, unit_id, property_id, and month are always populated
-- This prevents the payment auto-generation bug where these fields were NULL
-- =====================================================

-- First, update any existing NULL values to prevent constraint violations
-- (This assumes there are no orphaned payments - adjust as needed)

-- Update any NULL values in month field (calculate from due_date)
UPDATE payments
SET month = TO_CHAR(due_date, 'YYYY-MM')
WHERE month IS NULL AND due_date IS NOT NULL;

-- For any payments with NULL foreign keys, we need to get them from the lease
UPDATE payments p
SET
  tenant_id = l.tenant_id,
  landlord_id = l.landlord_id,
  unit_id = l.unit_id,
  property_id = l.property_id
FROM leases l
WHERE p.lease_id = l.id
AND (p.tenant_id IS NULL OR p.landlord_id IS NULL OR p.unit_id IS NULL OR p.property_id IS NULL);

-- Now add NOT NULL constraints to ensure these fields are always required
ALTER TABLE payments
  ALTER COLUMN tenant_id SET NOT NULL,
  ALTER COLUMN landlord_id SET NOT NULL,
  ALTER COLUMN unit_id SET NOT NULL,
  ALTER COLUMN property_id SET NOT NULL;

-- Add a constraint to ensure month is always populated for rent payments
-- (We'll keep it nullable for other payment types like deposits)
ALTER TABLE payments
  ADD CONSTRAINT payments_month_required_for_rent
  CHECK (payment_type != 'rent' OR month IS NOT NULL);

-- =====================================================
-- VERIFICATION QUERY
-- =====================================================
-- Run this to verify all payments have required fields:
-- SELECT COUNT(*) as null_count FROM payments
-- WHERE tenant_id IS NULL OR landlord_id IS NULL OR unit_id IS NULL OR property_id IS NULL;
-- Should return 0

-- Check for rent payments without month:
-- SELECT COUNT(*) as rent_without_month FROM payments
-- WHERE payment_type = 'rent' AND month IS NULL;
-- Should return 0
