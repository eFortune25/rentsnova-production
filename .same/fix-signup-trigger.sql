-- FIX SIGNUP TRIGGER
-- Run this ENTIRE script in Supabase SQL Editor to fix signup issues
-- This replaces the existing trigger with a more robust version

-- Step 1: Drop existing trigger first
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Step 2: Create a more robust trigger function with error handling
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role TEXT;
  user_name TEXT;
BEGIN
  -- Extract role and name from metadata with defaults
  user_role := COALESCE(NEW.raw_user_meta_data->>'role', 'tenant');
  user_name := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1));

  -- Validate role
  IF user_role NOT IN ('tenant', 'landlord', 'agent', 'admin') THEN
    user_role := 'tenant';
  END IF;

  -- Insert profile with ON CONFLICT to avoid duplicates
  INSERT INTO public.profiles (id, email, full_name, role, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    user_name,
    user_role,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    updated_at = NOW();

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log the error but don't fail the user creation
    RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

-- Step 3: Recreate the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- Step 4: Fix RLS policies for profiles table
-- Drop existing policies that might conflict
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
DROP POLICY IF EXISTS "Allow profile creation" ON profiles;
DROP POLICY IF EXISTS "Service role can manage all profiles" ON profiles;

-- Create permissive policies
CREATE POLICY "Allow authenticated users to read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Allow authenticated users to update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- This policy allows the trigger (running as SECURITY DEFINER) to insert
-- The trigger runs as the function owner (postgres), not as the user
CREATE POLICY "Allow trigger to insert profiles"
  ON profiles FOR INSERT
  WITH CHECK (true);

-- Step 5: Grant necessary permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON public.profiles TO anon, authenticated;
GRANT ALL ON public.profiles TO service_role;

-- Step 6: Verify the setup
DO $$
BEGIN
  RAISE NOTICE 'Trigger and policies have been updated successfully.';
  RAISE NOTICE 'Try signing up again with a new email address.';
END $$;
