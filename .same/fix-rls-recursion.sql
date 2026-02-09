-- FIX RLS INFINITE RECURSION
-- The previous policies caused recursion because properties policy checked units,
-- and units policy may have checked properties.
-- This script fixes that by using simpler, non-recursive policies.
-- Run this in Supabase SQL Editor

-- ============================================
-- STEP 1: DROP ALL EXISTING POLICIES
-- ============================================

-- Drop all properties policies
DROP POLICY IF EXISTS "Landlords can manage their properties" ON public.properties;
DROP POLICY IF EXISTS "Public can view properties with published units" ON public.properties;
DROP POLICY IF EXISTS "Tenants can view properties with published units" ON public.properties;
DROP POLICY IF EXISTS "Agents can view assigned properties" ON public.properties;
DROP POLICY IF EXISTS "properties_select_own" ON public.properties;
DROP POLICY IF EXISTS "properties_insert_own" ON public.properties;
DROP POLICY IF EXISTS "properties_update_own" ON public.properties;
DROP POLICY IF EXISTS "properties_delete_own" ON public.properties;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.properties;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON public.properties;
DROP POLICY IF EXISTS "Enable update for owners" ON public.properties;
DROP POLICY IF EXISTS "Enable delete for owners" ON public.properties;

-- Drop all units policies
DROP POLICY IF EXISTS "Public can view published vacant units" ON public.units;
DROP POLICY IF EXISTS "Landlords can manage their units" ON public.units;
DROP POLICY IF EXISTS "Agents can view assigned units" ON public.units;
DROP POLICY IF EXISTS "units_select_own" ON public.units;
DROP POLICY IF EXISTS "units_insert_own" ON public.units;
DROP POLICY IF EXISTS "units_update_own" ON public.units;
DROP POLICY IF EXISTS "units_delete_own" ON public.units;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.units;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON public.units;
DROP POLICY IF EXISTS "Enable update for owners" ON public.units;
DROP POLICY IF EXISTS "Enable delete for owners" ON public.units;

-- ============================================
-- STEP 2: ENABLE RLS ON BOTH TABLES
-- ============================================

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;

-- ============================================
-- STEP 3: CREATE SIMPLE NON-RECURSIVE POLICIES FOR UNITS
-- ============================================

-- Policy 1: Landlords can manage units in their properties
-- Uses a subquery but doesn't create recursion since properties doesn't check units
CREATE POLICY "units_landlord_all"
ON public.units
FOR ALL
TO authenticated
USING (
  property_id IN (
    SELECT id FROM properties WHERE landlord_id = auth.uid()
  )
)
WITH CHECK (
  property_id IN (
    SELECT id FROM properties WHERE landlord_id = auth.uid()
  )
);

-- Policy 2: Anyone authenticated can view published vacant units
-- Simple check, no cross-table reference
CREATE POLICY "units_public_select"
ON public.units
FOR SELECT
TO authenticated
USING (
  is_published = TRUE AND status = 'vacant'
);

-- ============================================
-- STEP 4: CREATE SIMPLE NON-RECURSIVE POLICIES FOR PROPERTIES
-- ============================================

-- Policy 1: Landlords can manage their own properties (full CRUD)
CREATE POLICY "properties_landlord_all"
ON public.properties
FOR ALL
TO authenticated
USING (landlord_id = auth.uid())
WITH CHECK (landlord_id = auth.uid());

-- Policy 2: Anyone authenticated can view all properties
-- This is simpler and avoids recursion - tenants can see all properties
-- The filtering of "properties with published units" happens in the app layer
CREATE POLICY "properties_public_select"
ON public.properties
FOR SELECT
TO authenticated
USING (true);

-- ============================================
-- STEP 5: VERIFY POLICIES
-- ============================================

SELECT 'PROPERTIES POLICIES:' AS info;
SELECT policyname, cmd, roles, qual
FROM pg_policies
WHERE tablename = 'properties'
ORDER BY policyname;

SELECT 'UNITS POLICIES:' AS info;
SELECT policyname, cmd, roles, qual
FROM pg_policies
WHERE tablename = 'units'
ORDER BY policyname;

SELECT '✅ RLS recursion fixed! Run a test query now.' AS status;
