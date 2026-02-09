-- FIX UNITS RLS - Allow Tenants to View Published Units
-- This allows tenants (and all authenticated users) to see published vacant units
-- Run this in Supabase SQL Editor

-- Enable RLS on units table
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;

-- Drop the policy if it exists (to avoid conflicts)
DROP POLICY IF EXISTS "Public can view published vacant units" ON public.units;

-- Add policy for anyone to view published vacant units
CREATE POLICY "Public can view published vacant units"
ON public.units
FOR SELECT
TO authenticated
USING (
  is_published = TRUE
  AND status = 'vacant'
);

-- Verify the policies
SELECT schemaname, tablename, policyname, cmd, roles
FROM pg_policies
WHERE tablename = 'units'
ORDER BY policyname;

SELECT 'Units RLS fixed! Tenants can now view published vacant units.' AS status;
