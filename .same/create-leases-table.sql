-- =====================================================
-- RentsNova: Leases Table Migration
-- Run this in your Supabase SQL Editor
-- =====================================================

-- Create leases table
CREATE TABLE IF NOT EXISTS leases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES applications(id) ON DELETE SET NULL,
  tenant_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  landlord_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,

  -- Terms
  start_date DATE NOT NULL,
  end_date DATE, -- NULL for month-to-month
  monthly_rent DECIMAL NOT NULL,
  security_deposit DECIMAL NOT NULL,
  due_day INTEGER DEFAULT 1 CHECK (due_day >= 1 AND due_day <= 28),

  -- Additional Terms
  late_fee_amount DECIMAL DEFAULT 0,
  late_fee_grace_days INTEGER DEFAULT 0,
  utilities_included JSONB DEFAULT '{}', -- {water: true, electricity: false, internet: false}
  pet_policy TEXT,
  parking_spaces INTEGER DEFAULT 0,
  special_terms TEXT,

  -- Documents
  lease_document_url TEXT,

  -- Signatures
  tenant_signed_at TIMESTAMPTZ,
  tenant_signature_data TEXT, -- Base64 signature image
  landlord_signed_at TIMESTAMPTZ,
  landlord_signature_data TEXT,

  -- Status
  status TEXT DEFAULT 'draft' CHECK (status IN (
    'draft',
    'pending_tenant_signature',
    'pending_landlord_signature',
    'active',
    'renewal_pending',
    'termination_notice',
    'expired',
    'completed',
    'cancelled'
  )),

  -- Termination
  termination_notice_date DATE,
  termination_reason TEXT,
  move_out_date DATE,
  security_deposit_returned DECIMAL,
  security_deposit_deductions JSONB DEFAULT '[]',

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_leases_tenant_id ON leases(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leases_landlord_id ON leases(landlord_id);
CREATE INDEX IF NOT EXISTS idx_leases_unit_id ON leases(unit_id);
CREATE INDEX IF NOT EXISTS idx_leases_property_id ON leases(property_id);
CREATE INDEX IF NOT EXISTS idx_leases_status ON leases(status);
CREATE INDEX IF NOT EXISTS idx_leases_application_id ON leases(application_id);

-- Enable RLS
ALTER TABLE leases ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Tenants can view their own leases
CREATE POLICY "Tenants can view own leases"
  ON leases FOR SELECT
  TO authenticated
  USING (tenant_id = auth.uid());

-- Landlords can view leases for their properties
CREATE POLICY "Landlords can view their leases"
  ON leases FOR SELECT
  TO authenticated
  USING (landlord_id = auth.uid());

-- Landlords can create leases for their properties
CREATE POLICY "Landlords can create leases"
  ON leases FOR INSERT
  TO authenticated
  WITH CHECK (landlord_id = auth.uid());

-- Landlords can update their leases
CREATE POLICY "Landlords can update their leases"
  ON leases FOR UPDATE
  TO authenticated
  USING (landlord_id = auth.uid())
  WITH CHECK (landlord_id = auth.uid());

-- Tenants can update leases (for signing)
CREATE POLICY "Tenants can sign their leases"
  ON leases FOR UPDATE
  TO authenticated
  USING (tenant_id = auth.uid())
  WITH CHECK (tenant_id = auth.uid());

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_leases_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS leases_updated_at ON leases;
CREATE TRIGGER leases_updated_at
  BEFORE UPDATE ON leases
  FOR EACH ROW
  EXECUTE FUNCTION update_leases_updated_at();

-- =====================================================
-- VERIFY: Run this to check the table was created
-- =====================================================
-- SELECT * FROM leases LIMIT 1;
