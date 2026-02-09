-- RentsNova: Add missing property columns
-- Run this in your Supabase SQL Editor

-- Add unit_count column
ALTER TABLE properties
ADD COLUMN IF NOT EXISTS unit_count INTEGER DEFAULT 1;

-- Add property_type column
ALTER TABLE properties
ADD COLUMN IF NOT EXISTS property_type TEXT DEFAULT 'building';

-- Add neighborhood column (quarter/area within city)
ALTER TABLE properties
ADD COLUMN IF NOT EXISTS neighborhood TEXT DEFAULT '';

-- Verify the columns were added
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'properties'
AND column_name IN ('unit_count', 'property_type', 'neighborhood');
