-- FIX PROPERTIES RLS POLICIES (v2)
-- Run this in Supabase SQL Editor to fix property creation issues

-- Step 1: Drop ALL existing property policies
DROP POLICY IF EXISTS "Landlords can manage their properties" ON properties;
DROP POLICY IF EXISTS "Landlords can view their properties" ON properties;
DROP POLICY IF EXISTS "Landlords can create properties" ON properties;
DROP POLICY IF EXISTS "Landlords can update their properties" ON properties;
DROP POLICY IF EXISTS "Landlords can delete their properties" ON properties;
DROP POLICY IF EXISTS "Agents can view assigned properties" ON properties;
DROP POLICY IF EXISTS "Public can view properties with published units" ON properties;

-- Step 2: Create separate policies for each operation

-- SELECT: Landlords can view their own properties
CREATE POLICY "Landlords can view their properties"
  ON properties FOR SELECT
  TO authenticated
  USING (auth.uid() = landlord_id);

-- INSERT: Landlords can create properties (WITH CHECK is required for INSERT)
CREATE POLICY "Landlords can create properties"
  ON properties FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = landlord_id);

-- UPDATE: Landlords can update their properties
CREATE POLICY "Landlords can update their properties"
  ON properties FOR UPDATE
  TO authenticated
  USING (auth.uid() = landlord_id);

-- DELETE: Landlords can delete their properties
CREATE POLICY "Landlords can delete their properties"
  ON properties FOR DELETE
  TO authenticated
  USING (auth.uid() = landlord_id);

-- Agents can view assigned properties
CREATE POLICY "Agents can view assigned properties"
  ON properties FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM agent_assignments aa
      WHERE aa.property_id = properties.id
        AND aa.agent_id = auth.uid()
    )
  );

-- Public can view properties with published units
CREATE POLICY "Public can view properties with published units"
  ON properties FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM units u
      WHERE u.property_id = properties.id
        AND u.is_published = TRUE
        AND u.status = 'vacant'
    )
  );

-- Step 3: Grant permissions
GRANT ALL ON properties TO authenticated;
GRANT SELECT ON properties TO anon;

-- Step 4: Verify RLS is enabled
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;

-- Step 5: Verify
DO $$
BEGIN
  RAISE NOTICE 'Properties RLS policies have been updated successfully!';
END $$;
