-- FIX PROPERTIES RLS - Allow Tenants to View Properties
-- This allows tenants to see properties with published units (for tour requests)
-- Run this in Supabase SQL Editor

-- Enable RLS
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS properties_select_own ON public.properties;
DROP POLICY IF EXISTS properties_insert_own ON public.properties;
DROP POLICY IF EXISTS properties_update_own ON public.properties;
DROP POLICY IF EXISTS properties_delete_own ON public.properties;
DROP POLICY IF EXISTS "Public can view properties with published units" ON public.properties;
DROP POLICY IF EXISTS "Tenants can view properties with published units" ON public.properties;

-- Policy 1: Landlords can manage their own properties (full access)
CREATE POLICY "Landlords can manage their properties"
ON public.properties
FOR ALL
TO authenticated
USING (landlord_id = auth.uid())
WITH CHECK (landlord_id = auth.uid());

-- Policy 2: Anyone (including tenants) can view properties that have published units
-- This allows tenants to request tours
CREATE POLICY "Public can view properties with published units"
ON public.properties
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM units u
    WHERE u.property_id = properties.id
      AND u.is_published = TRUE
      AND u.status = 'vacant'
  )
);

-- Policy 3: Agents can view properties they're assigned to
CREATE POLICY "Agents can view assigned properties"
ON public.properties
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM agent_assignments aa
    WHERE aa.property_id = properties.id
      AND aa.agent_id = auth.uid()
  )
);

-- Verify the policies
SELECT schemaname, tablename, policyname, cmd, roles
FROM pg_policies
WHERE tablename = 'properties'
ORDER BY policyname;

SELECT 'Properties RLS fixed! Tenants can now view properties with published units.' AS status;
