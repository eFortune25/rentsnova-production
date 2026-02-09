-- =====================================================
-- Fix conversation_id column - Make it nullable
-- Run this in your Supabase SQL Editor
-- =====================================================

-- Remove NOT NULL constraint from conversation_id
ALTER TABLE applications
ALTER COLUMN conversation_id DROP NOT NULL;

-- Verify the change
SELECT column_name, is_nullable, data_type
FROM information_schema.columns
WHERE table_name = 'applications'
  AND column_name = 'conversation_id';
