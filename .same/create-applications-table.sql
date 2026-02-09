-- =====================================================
-- RentsNova: Applications Table Migration
-- Run this in your Supabase SQL Editor
-- =====================================================

-- Create applications table for tracking rental application workflow
CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  landlord_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

  -- Tour stage
  tour_requested_at TIMESTAMPTZ,
  tour_scheduled_date DATE,
  tour_scheduled_time TEXT,
  tour_message TEXT,
  tour_completed_at TIMESTAMPTZ,

  -- Express interest stage
  want_to_apply BOOLEAN DEFAULT false,
  want_to_apply_at TIMESTAMPTZ,

  -- Application form stage
  application_data JSONB, -- Stores form fields: name, id_number, employment, references, etc.
  application_submitted_at TIMESTAMPTZ,

  -- Decision stage
  decision TEXT CHECK (decision IN ('pending', 'approved', 'rejected')),
  decision_at TIMESTAMPTZ,
  decision_notes TEXT,

  -- Metadata
  status TEXT DEFAULT 'tour_requested' CHECK (status IN (
    'tour_requested',
    'tour_scheduled',
    'tour_completed',
    'interested',
    'application_submitted',
    'approved',
    'rejected',
    'cancelled'
  )),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_applications_tenant_id ON applications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_applications_landlord_id ON applications(landlord_id);
CREATE INDEX IF NOT EXISTS idx_applications_unit_id ON applications(unit_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);

-- Enable RLS
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Tenants can view their own applications
CREATE POLICY "Tenants can view own applications"
  ON applications FOR SELECT
  TO authenticated
  USING (tenant_id = auth.uid());

-- Tenants can create applications (tour requests)
CREATE POLICY "Tenants can create applications"
  ON applications FOR INSERT
  TO authenticated
  WITH CHECK (tenant_id = auth.uid());

-- Tenants can update their own applications (express interest, submit form)
CREATE POLICY "Tenants can update own applications"
  ON applications FOR UPDATE
  TO authenticated
  USING (tenant_id = auth.uid())
  WITH CHECK (tenant_id = auth.uid());

-- Landlords can view applications for their properties
CREATE POLICY "Landlords can view applications for their units"
  ON applications FOR SELECT
  TO authenticated
  USING (landlord_id = auth.uid());

-- Landlords can update applications (mark tour complete, approve/reject)
CREATE POLICY "Landlords can update applications for their units"
  ON applications FOR UPDATE
  TO authenticated
  USING (landlord_id = auth.uid())
  WITH CHECK (landlord_id = auth.uid());

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_applications_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS applications_updated_at ON applications;
CREATE TRIGGER applications_updated_at
  BEFORE UPDATE ON applications
  FOR EACH ROW
  EXECUTE FUNCTION update_applications_updated_at();

-- =====================================================
-- VERIFY: Run this to check the table was created
-- =====================================================
-- SELECT * FROM applications LIMIT 1;
