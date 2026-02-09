-- Run this in Supabase SQL Editor to fix profile creation

-- Drop the existing insert policy
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;

-- Create a more permissive insert policy that allows the trigger to work
CREATE POLICY "Allow profile creation"
  ON profiles FOR INSERT
  WITH CHECK (true);

-- Also add a policy to allow service role to manage all profiles
CREATE POLICY "Service role can manage all profiles"
  ON profiles FOR ALL
  USING (auth.role() = 'service_role');
