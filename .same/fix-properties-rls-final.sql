-- FIX PROPERTIES RLS - FINAL VERSION
-- This fixes the infinite recursion error
-- Run this in Supabase SQL Editor

-- Enable RLS
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

-- Drop ALL existing policies on properties (prevents recursion)
DO $$
DECLARE pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.properties;', pol.policyname);
  END LOOP;
END $$;

-- Create SIMPLE non-recursive policies using landlord_id
CREATE POLICY properties_select_own
ON public.properties
FOR SELECT
TO authenticated
USING (landlord_id = auth.uid());

CREATE POLICY properties_insert_own
ON public.properties
FOR INSERT
TO authenticated
WITH CHECK (landlord_id = auth.uid());

CREATE POLICY properties_update_own
ON public.properties
FOR UPDATE
TO authenticated
USING (landlord_id = auth.uid())
WITH CHECK (landlord_id = auth.uid());

CREATE POLICY properties_delete_own
ON public.properties
FOR DELETE
TO authenticated
USING (landlord_id = auth.uid());

-- Verify
SELECT 'Properties RLS policies created successfully!' as status;
