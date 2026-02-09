-- ============================================
-- ADD TENANT_SIGNED STATUS TO INSPECTIONS
-- Run this in Supabase SQL Editor
-- ============================================

-- The inspection workflow now includes a TENANT_SIGNED status:
-- DRAFT -> SUBMITTED -> TENANT_SIGNED -> LOCKED
--
-- DRAFT: Landlord/agent creates inspection with videos
-- SUBMITTED: Landlord submits to tenant for review
-- TENANT_SIGNED: Tenant has reviewed and signed
-- LOCKED: Landlord signs and locks (finalized)

-- Drop old check constraint and add new one with TENANT_SIGNED
ALTER TABLE public.inspections
  DROP CONSTRAINT IF EXISTS inspections_status_check;

ALTER TABLE public.inspections
  ADD CONSTRAINT inspections_status_check
  CHECK (status IN ('DRAFT', 'SUBMITTED', 'TENANT_SIGNED', 'LOCKED'));

-- Verify the update
SELECT
  conname AS constraint_name,
  consrc AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'public.inspections'::regclass
  AND contype = 'c';

SELECT 'TENANT_SIGNED status added to inspections!' AS status;
