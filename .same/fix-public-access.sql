-- FIX PUBLIC ACCESS FOR LANDING PAGE
-- The landing page uses anonymous (not authenticated) access
-- Current policies only allow 'authenticated' users
-- This script adds policies for 'anon' role to view published listings

-- ============================================
-- STEP 1: ADD ANONYMOUS ACCESS TO UNITS
-- ============================================

-- Allow anonymous users to view published vacant units
CREATE POLICY "units_anon_read_published"
ON public.units
FOR SELECT
TO anon
USING (is_published = true AND status = 'vacant');

-- ============================================
-- STEP 2: ADD ANONYMOUS ACCESS TO PROPERTIES
-- ============================================

-- Allow anonymous users to view all properties
-- (filtering for "properties with published units" happens in app layer)
CREATE POLICY "properties_anon_read_all"
ON public.properties
FOR SELECT
TO anon
USING (true);

-- ============================================
-- STEP 3: VERIFY ALL POLICIES
-- ============================================

SELECT 'FINAL POLICIES AFTER FIX:' AS result;

SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE tablename IN ('properties', 'units')
ORDER BY tablename, policyname;

SELECT '✅ Anonymous access enabled! Landing page should now show listings.' AS status;
