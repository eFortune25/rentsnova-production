-- =====================================================
-- Add tour_message column to applications table
-- Run this in your Supabase SQL Editor
-- =====================================================

-- Add tour_message column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'applications' AND column_name = 'tour_message'
  ) THEN
    ALTER TABLE applications ADD COLUMN tour_message TEXT;
  END IF;
END $$;

-- Verify the column was added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'applications'
  AND column_name = 'tour_message';
