-- =====================================================
-- Fix Applications Table - Add All Missing Columns
-- Run this in your Supabase SQL Editor
-- =====================================================

-- Add all missing columns if they don't exist
DO $$
BEGIN
  -- Tour stage columns
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'tour_requested_at') THEN
    ALTER TABLE applications ADD COLUMN tour_requested_at TIMESTAMPTZ;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'tour_scheduled_date') THEN
    ALTER TABLE applications ADD COLUMN tour_scheduled_date DATE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'tour_scheduled_time') THEN
    ALTER TABLE applications ADD COLUMN tour_scheduled_time TEXT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'tour_message') THEN
    ALTER TABLE applications ADD COLUMN tour_message TEXT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'tour_completed_at') THEN
    ALTER TABLE applications ADD COLUMN tour_completed_at TIMESTAMPTZ;
  END IF;

  -- Express interest stage columns
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'want_to_apply') THEN
    ALTER TABLE applications ADD COLUMN want_to_apply BOOLEAN DEFAULT false;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'want_to_apply_at') THEN
    ALTER TABLE applications ADD COLUMN want_to_apply_at TIMESTAMPTZ;
  END IF;

  -- Application form stage columns
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'application_data') THEN
    ALTER TABLE applications ADD COLUMN application_data JSONB;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'application_submitted_at') THEN
    ALTER TABLE applications ADD COLUMN application_submitted_at TIMESTAMPTZ;
  END IF;

  -- Decision stage columns
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'decision') THEN
    ALTER TABLE applications ADD COLUMN decision TEXT CHECK (decision IN ('pending', 'approved', 'rejected'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'decision_at') THEN
    ALTER TABLE applications ADD COLUMN decision_at TIMESTAMPTZ;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'decision_notes') THEN
    ALTER TABLE applications ADD COLUMN decision_notes TEXT;
  END IF;

  -- Status column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applications' AND column_name = 'status') THEN
    ALTER TABLE applications ADD COLUMN status TEXT DEFAULT 'tour_requested' CHECK (status IN (
      'tour_requested',
      'tour_scheduled',
      'tour_completed',
      'interested',
      'application_submitted',
      'approved',
      'rejected',
      'cancelled'
    ));
  END IF;

END $$;

-- Verify all columns were added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'applications'
ORDER BY ordinal_position;
