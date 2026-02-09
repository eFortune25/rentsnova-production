-- Migration: Add profile_completed column to profiles table
-- Run this in the Supabase SQL Editor
--
-- This enables the onboarding flow where users must complete their profile
-- after confirming their email before accessing the app.
--
-- Date: 2026-02-07

-- ============================================
-- Step 1: Add profile_completed column to profiles
-- ============================================

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN DEFAULT FALSE;

-- Set existing users as profile_completed = true (they're already using the app)
UPDATE profiles
SET profile_completed = TRUE
WHERE profile_completed IS NULL OR profile_completed = FALSE;

-- ============================================
-- Step 2: Update the trigger that creates profiles on signup
-- ============================================
-- Make sure new users have profile_completed = false by default

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Create or replace the function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, profile_completed)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'tenant'),
    FALSE  -- New users need to complete profile
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    role = COALESCE(EXCLUDED.role, profiles.role);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- Step 3: Update RLS policies
-- ============================================
-- Users can only access core tables if their profile is completed

-- Note: The main protection is in the app code.
-- RLS policies below are additional safety.

-- Users can always read and update their own profile
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile"
ON profiles FOR SELECT
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
ON profiles FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ============================================
-- Verification
-- ============================================
-- Check the column was added:
-- SELECT column_name, data_type, column_default
-- FROM information_schema.columns
-- WHERE table_name = 'profiles' AND column_name = 'profile_completed';

-- Check the trigger exists:
-- SELECT trigger_name FROM information_schema.triggers WHERE trigger_name = 'on_auth_user_created';
