-- RentsNova Global Expansion Migration
-- This migration adds support for:
-- 1. Multi-currency (property-based)
-- 2. Global phone numbers (E.164 format)
-- 3. Language preferences
-- 4. Country metadata

-- ============================================
-- STEP 1: UPDATE PROFILES TABLE
-- ============================================

-- Add country_code for users (ISO 3166-1 alpha-2)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS country_code TEXT;

-- Add preferred_language (en/fr)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS preferred_language TEXT DEFAULT 'en'
  CHECK (preferred_language IN ('en', 'fr'));

-- Note: phone column already exists, we'll store in E.164 format (+237xxx, +1xxx, etc.)
-- No schema change needed, just validation in the app

-- ============================================
-- STEP 2: UPDATE PROPERTIES TABLE
-- ============================================

-- Add country_code for properties (ISO 3166-1 alpha-2)
ALTER TABLE properties ADD COLUMN IF NOT EXISTS country_code TEXT;

-- Add currency (ISO 4217) - e.g., XAF, USD, EUR, NGN
ALTER TABLE properties ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'XAF';

-- Add currency_locked flag - set to true after first unit is created
ALTER TABLE properties ADD COLUMN IF NOT EXISTS currency_locked BOOLEAN DEFAULT FALSE;

-- ============================================
-- STEP 3: UPDATE UNITS TABLE
-- ============================================

-- Add rent_amount_minor for storing amounts in smallest currency unit (cents, centimes, etc.)
-- This is more precise for currencies with different decimal places
ALTER TABLE units ADD COLUMN IF NOT EXISTS rent_amount_minor INTEGER;
ALTER TABLE units ADD COLUMN IF NOT EXISTS deposit_amount_minor INTEGER;

-- ============================================
-- STEP 4: UPDATE LEASES TABLE
-- ============================================

-- Add currency to leases (inherited from property at lease creation time)
ALTER TABLE leases ADD COLUMN IF NOT EXISTS currency TEXT;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS rent_amount_minor INTEGER;

-- ============================================
-- STEP 5: UPDATE PAYMENTS TABLE
-- ============================================

-- Add currency and minor amounts to payments
ALTER TABLE payments ADD COLUMN IF NOT EXISTS currency TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS amount_due_minor INTEGER;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS amount_paid_minor INTEGER;

-- ============================================
-- STEP 6: TRIGGER TO LOCK CURRENCY
-- ============================================

-- Lock currency when first unit is created for a property
CREATE OR REPLACE FUNCTION lock_property_currency()
RETURNS TRIGGER AS $$
BEGIN
  -- When a unit is created, lock the property's currency
  UPDATE properties
  SET currency_locked = TRUE
  WHERE id = NEW.property_id AND currency_locked = FALSE;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS lock_currency_on_unit_create ON units;
CREATE TRIGGER lock_currency_on_unit_create
  AFTER INSERT ON units
  FOR EACH ROW EXECUTE FUNCTION lock_property_currency();

-- ============================================
-- STEP 7: UPDATE SIGNUP TRIGGER
-- ============================================

-- Update the handle_new_user function to include new fields
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, role, preferred_language, country_code)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'role', 'tenant'),
    COALESCE(NEW.raw_user_meta_data->>'preferred_language', 'en'),
    NEW.raw_user_meta_data->>'country_code'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- MIGRATION NOTES
-- ============================================
--
-- After running this migration:
-- 1. Existing properties will have currency = 'XAF' (default)
-- 2. Existing users will have preferred_language = 'en' (default)
-- 3. New properties can select any supported currency
-- 4. Currency is locked after first unit is created
-- 5. Phone numbers should be stored in E.164 format (+countrycode + number)
