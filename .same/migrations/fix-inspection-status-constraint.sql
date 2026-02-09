-- Migration: Add TENANT_SIGNED to inspections status check constraint
-- Run this in the Supabase SQL Editor
--
-- ISSUE: Check constraint on inspections.status doesn't include TENANT_SIGNED
-- ERROR: 23514 - new row violates check constraint "inspections_status_check"
--
-- Date: 2026-02-07

-- ============================================
-- Step 1: Drop the existing check constraint
-- ============================================

ALTER TABLE inspections
DROP CONSTRAINT IF EXISTS inspections_status_check;

-- ============================================
-- Step 2: Add new check constraint with TENANT_SIGNED included
-- ============================================

ALTER TABLE inspections
ADD CONSTRAINT inspections_status_check
CHECK (status IN ('DRAFT', 'SUBMITTED', 'TENANT_SIGNED', 'LOCKED'));

-- ============================================
-- Verification
-- ============================================
-- Check that the constraint was updated:
-- SELECT conname, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid = 'inspections'::regclass AND contype = 'c';
