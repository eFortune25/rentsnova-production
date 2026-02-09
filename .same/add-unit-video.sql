-- ============================================
-- RentsNova - Add Video URL to Units
-- Run this in your Supabase SQL Editor
-- ============================================

-- Add video_url column to units table
ALTER TABLE units
ADD COLUMN IF NOT EXISTS video_url TEXT;

-- Verify the column was added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'units' AND column_name = 'video_url';
