-- RentsNova: Add new unit fields
-- Run this in your Supabase SQL Editor to add the missing columns

-- Add unit_type column (for categorizing units)
ALTER TABLE units
ADD COLUMN IF NOT EXISTS unit_type TEXT DEFAULT 'apartment';

-- Add due_day column (1-28, the day rent is due each month)
ALTER TABLE units
ADD COLUMN IF NOT EXISTS due_day INTEGER DEFAULT 1;

-- Add available_from column (date when unit becomes available)
ALTER TABLE units
ADD COLUMN IF NOT EXISTS available_from DATE;

-- Verify the columns were added
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'units'
AND column_name IN ('unit_type', 'due_day', 'available_from');
