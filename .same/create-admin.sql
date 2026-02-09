-- RentsNova: Upgrade Account to Admin
-- Run this in your Supabase SQL Editor to make admin@com an admin user

-- Update the role to admin
UPDATE profiles
SET role = 'admin'
WHERE email = 'admin@com';

-- Verify the change
SELECT id, email, full_name, role, created_at
FROM profiles
WHERE email = 'admin@com';
