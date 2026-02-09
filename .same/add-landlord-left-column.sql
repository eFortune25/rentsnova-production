-- Add landlord_left column to conversations table
-- This allows landlords to leave conversations while tenants and agents continue

-- Add the column
ALTER TABLE conversations
ADD COLUMN IF NOT EXISTS landlord_left BOOLEAN DEFAULT FALSE;

-- Verify the column was added
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'conversations' AND column_name = 'landlord_left';

-- Success message
SELECT '✅ landlord_left column added to conversations table' AS status;
