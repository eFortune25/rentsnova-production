-- COMPLETE RLS FIX - Aggressive Policy Reset
-- This script will:
-- 1. Show ALL existing policies on properties and units
-- 2. Drop ALL policies (using dynamic SQL)
-- 3. Create minimal, non-recursive policies
-- Run this in Supabase SQL Editor

-- ============================================
-- STEP 1: DIAGNOSTIC - Show all current policies
-- ============================================

SELECT 'CURRENT POLICIES ON PROPERTIES AND UNITS:' AS diagnostic;

SELECT tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE tablename IN ('properties', 'units')
ORDER BY tablename, policyname;

-- ============================================
-- STEP 2: DISABLE RLS TEMPORARILY
-- ============================================

ALTER TABLE public.properties DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.units DISABLE ROW LEVEL SECURITY;

-- ============================================
-- STEP 3: DROP ALL POLICIES ON PROPERTIES
-- ============================================

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'properties'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.properties', pol.policyname);
        RAISE NOTICE 'Dropped policy: %', pol.policyname;
    END LOOP;
END $$;

-- ============================================
-- STEP 4: DROP ALL POLICIES ON UNITS
-- ============================================

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'units'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.units', pol.policyname);
        RAISE NOTICE 'Dropped policy: %', pol.policyname;
    END LOOP;
END $$;

-- ============================================
-- STEP 5: VERIFY ALL POLICIES ARE GONE
-- ============================================

SELECT 'POLICIES AFTER CLEANUP (should be empty):' AS verification;

SELECT tablename, policyname
FROM pg_policies
WHERE tablename IN ('properties', 'units');

-- ============================================
-- STEP 6: RE-ENABLE RLS
-- ============================================

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;

-- ============================================
-- STEP 7: CREATE MINIMAL PROPERTIES POLICIES
-- ============================================

-- Landlords can do everything with their own properties
CREATE POLICY "properties_owner_all"
ON public.properties
FOR ALL
TO authenticated
USING (landlord_id = auth.uid())
WITH CHECK (landlord_id = auth.uid());

-- Everyone can read all properties (simple, no subqueries)
CREATE POLICY "properties_read_all"
ON public.properties
FOR SELECT
TO authenticated
USING (true);

-- ============================================
-- STEP 8: CREATE MINIMAL UNITS POLICIES
-- ============================================

-- For units, we need to be careful not to create recursion
-- Option: Use a security definer function to check ownership

-- First, create a helper function that bypasses RLS
CREATE OR REPLACE FUNCTION public.is_property_owner(prop_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.properties
    WHERE id = prop_id AND landlord_id = auth.uid()
  );
$$;

-- Landlords can manage units in their properties (using the function)
CREATE POLICY "units_owner_all"
ON public.units
FOR ALL
TO authenticated
USING (public.is_property_owner(property_id))
WITH CHECK (public.is_property_owner(property_id));

-- Everyone can read published vacant units
CREATE POLICY "units_read_published"
ON public.units
FOR SELECT
TO authenticated
USING (is_published = true AND status = 'vacant');

-- ============================================
-- STEP 9: FINAL VERIFICATION
-- ============================================

SELECT 'FINAL POLICIES:' AS result;

SELECT tablename, policyname, cmd
FROM pg_policies
WHERE tablename IN ('properties', 'units')
ORDER BY tablename, policyname;

SELECT '✅ RLS policies have been completely reset!' AS status;
