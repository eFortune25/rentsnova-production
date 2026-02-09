-- Migration: Fix RLS for tenant inspection signing
-- Run this in the Supabase SQL Editor
--
-- ISSUE: Tenants cannot sign inspections because RLS blocks UPDATE on inspections table
-- ERROR: PGRST116 - "The result contains 0 rows"
--
-- Date: 2026-02-07

-- ============================================
-- Step 1: Check current RLS policies on inspections
-- ============================================
-- Run this first to see existing policies:
-- SELECT policyname, cmd, qual, with_check FROM pg_policies WHERE tablename = 'inspections';

-- ============================================
-- Step 2: Add UPDATE policy for tenants
-- ============================================

-- Drop existing tenant update policy if it exists
DROP POLICY IF EXISTS "Tenants can update their assigned inspections" ON inspections;

-- Create new policy: Allow tenants to update inspections they are assigned to
-- This allows tenants to sign inspections (change status from SUBMITTED to TENANT_SIGNED)
CREATE POLICY "Tenants can update their assigned inspections"
ON inspections
FOR UPDATE
USING (
  -- Tenant must be assigned to this inspection
  tenant_id = auth.uid()
)
WITH CHECK (
  -- Tenant must be assigned to this inspection
  tenant_id = auth.uid()
);

-- ============================================
-- Step 3: Also ensure tenants can READ inspections they're assigned to
-- ============================================

-- Drop existing tenant select policy if it exists
DROP POLICY IF EXISTS "Tenants can view their assigned inspections" ON inspections;

-- Create SELECT policy for tenants
CREATE POLICY "Tenants can view their assigned inspections"
ON inspections
FOR SELECT
USING (
  tenant_id = auth.uid()
);

-- ============================================
-- Step 4: Ensure tenants can add signatures
-- ============================================

-- Drop existing policy if it exists
DROP POLICY IF EXISTS "Users can add signatures to inspections they're part of" ON inspection_signatures;

-- Allow users to insert signatures on inspections they're involved with
CREATE POLICY "Users can add signatures to inspections they're part of"
ON inspection_signatures
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM inspections
    WHERE inspections.id = inspection_signatures.inspection_id
    AND (
      inspections.tenant_id = auth.uid()
      OR inspections.landlord_id = auth.uid()
      OR inspections.agent_id = auth.uid()
      OR inspections.created_by = auth.uid()
    )
  )
);

-- Allow users to update their own signatures
DROP POLICY IF EXISTS "Users can update their own signatures" ON inspection_signatures;

CREATE POLICY "Users can update their own signatures"
ON inspection_signatures
FOR UPDATE
USING (signed_by = auth.uid())
WITH CHECK (signed_by = auth.uid());

-- Allow users to view signatures on inspections they're part of
DROP POLICY IF EXISTS "Users can view signatures on their inspections" ON inspection_signatures;

CREATE POLICY "Users can view signatures on their inspections"
ON inspection_signatures
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM inspections
    WHERE inspections.id = inspection_signatures.inspection_id
    AND (
      inspections.tenant_id = auth.uid()
      OR inspections.landlord_id = auth.uid()
      OR inspections.agent_id = auth.uid()
      OR inspections.created_by = auth.uid()
    )
  )
);

-- ============================================
-- Verification
-- ============================================
-- After running, verify policies exist:
-- SELECT policyname, cmd FROM pg_policies WHERE tablename = 'inspections';
-- SELECT policyname, cmd FROM pg_policies WHERE tablename = 'inspection_signatures';
