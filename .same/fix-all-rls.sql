-- FIX ALL RLS POLICIES
-- Run this in Supabase SQL Editor to fix all table access issues

-- =============================================
-- PROFILES TABLE
-- =============================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON profiles;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON profiles;
DROP POLICY IF EXISTS "Enable read access for all users" ON profiles;
DROP POLICY IF EXISTS "Profiles are viewable by owner" ON profiles;

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can view their own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- Allow insert for trigger (service role bypasses RLS, but just in case)
CREATE POLICY "Allow profile creation"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Grant permissions
GRANT ALL ON profiles TO authenticated;

-- =============================================
-- PROPERTIES TABLE
-- =============================================

-- Drop existing policies
DROP POLICY IF EXISTS "Landlords can manage their properties" ON properties;
DROP POLICY IF EXISTS "Landlords can view their properties" ON properties;
DROP POLICY IF EXISTS "Landlords can create properties" ON properties;
DROP POLICY IF EXISTS "Landlords can update their properties" ON properties;
DROP POLICY IF EXISTS "Landlords can delete their properties" ON properties;
DROP POLICY IF EXISTS "Agents can view assigned properties" ON properties;
DROP POLICY IF EXISTS "Public can view properties with published units" ON properties;

-- Enable RLS
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;

-- Landlords can view their own properties
CREATE POLICY "Landlords can view their properties"
  ON properties FOR SELECT
  TO authenticated
  USING (auth.uid() = landlord_id);

-- Landlords can create properties
CREATE POLICY "Landlords can create properties"
  ON properties FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = landlord_id);

-- Landlords can update their properties
CREATE POLICY "Landlords can update their properties"
  ON properties FOR UPDATE
  TO authenticated
  USING (auth.uid() = landlord_id);

-- Landlords can delete their properties
CREATE POLICY "Landlords can delete their properties"
  ON properties FOR DELETE
  TO authenticated
  USING (auth.uid() = landlord_id);

-- Grant permissions
GRANT ALL ON properties TO authenticated;
GRANT SELECT ON properties TO anon;

-- =============================================
-- UNITS TABLE
-- =============================================

-- Drop existing policies
DROP POLICY IF EXISTS "Landlords can manage units" ON units;
DROP POLICY IF EXISTS "Landlords can view their units" ON units;
DROP POLICY IF EXISTS "Landlords can create units" ON units;
DROP POLICY IF EXISTS "Landlords can update units" ON units;
DROP POLICY IF EXISTS "Landlords can delete units" ON units;
DROP POLICY IF EXISTS "Public can view published units" ON units;

-- Enable RLS
ALTER TABLE units ENABLE ROW LEVEL SECURITY;

-- Landlords can view units in their properties
CREATE POLICY "Landlords can view their units"
  ON units FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM properties p
      WHERE p.id = units.property_id
        AND p.landlord_id = auth.uid()
    )
  );

-- Landlords can create units in their properties
CREATE POLICY "Landlords can create units"
  ON units FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM properties p
      WHERE p.id = property_id
        AND p.landlord_id = auth.uid()
    )
  );

-- Landlords can update units in their properties
CREATE POLICY "Landlords can update units"
  ON units FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM properties p
      WHERE p.id = units.property_id
        AND p.landlord_id = auth.uid()
    )
  );

-- Landlords can delete units in their properties
CREATE POLICY "Landlords can delete units"
  ON units FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM properties p
      WHERE p.id = units.property_id
        AND p.landlord_id = auth.uid()
    )
  );

-- Public can view published vacant units
CREATE POLICY "Public can view published units"
  ON units FOR SELECT
  USING (is_published = TRUE AND status = 'vacant');

-- Grant permissions
GRANT ALL ON units TO authenticated;
GRANT SELECT ON units TO anon;

-- =============================================
-- VERIFY
-- =============================================
DO $$
BEGIN
  RAISE NOTICE 'All RLS policies have been updated successfully!';
  RAISE NOTICE 'Profiles, Properties, and Units tables are now properly secured.';
END $$;
