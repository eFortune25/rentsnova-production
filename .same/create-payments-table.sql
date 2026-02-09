-- =============================================
-- PAYMENTS TABLE MIGRATION
-- Run this in Supabase SQL Editor
-- =============================================

-- Create payments table
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id UUID REFERENCES leases(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES profiles(id),
  landlord_id UUID REFERENCES profiles(id),
  unit_id UUID REFERENCES units(id),
  property_id UUID REFERENCES properties(id),

  -- Payment details
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(10) DEFAULT 'XAF',
  payment_type VARCHAR(50) NOT NULL DEFAULT 'rent', -- 'rent', 'deposit', 'late_fee', 'utility', 'other'
  payment_method VARCHAR(50), -- 'mobile_money', 'bank_transfer', 'cash', 'card'

  -- Period tracking (for rent payments)
  period_start DATE,
  period_end DATE,
  period_label VARCHAR(50), -- e.g., "January 2026"
  due_date DATE NOT NULL,

  -- Status tracking
  status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'paid', 'partial', 'overdue', 'cancelled'
  paid_at TIMESTAMP WITH TIME ZONE,
  paid_amount DECIMAL(12,2) DEFAULT 0,

  -- Reference & notes
  reference_number VARCHAR(100),
  transaction_id VARCHAR(100),
  notes TEXT,
  receipt_url TEXT,

  -- Who recorded the payment
  recorded_by UUID REFERENCES profiles(id),
  recorded_at TIMESTAMP WITH TIME ZONE,

  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_payments_lease_id ON payments(lease_id);
CREATE INDEX IF NOT EXISTS idx_payments_tenant_id ON payments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payments_landlord_id ON payments(landlord_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_due_date ON payments(due_date);
CREATE INDEX IF NOT EXISTS idx_payments_period ON payments(period_start, period_end);

-- Enable RLS
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Tenants can view their own payments
CREATE POLICY "Tenants can view own payments"
  ON payments FOR SELECT
  TO authenticated
  USING (tenant_id = auth.uid());

-- Landlords can view payments for their properties
CREATE POLICY "Landlords can view payments for their properties"
  ON payments FOR SELECT
  TO authenticated
  USING (landlord_id = auth.uid());

-- Landlords can create payments for their leases
CREATE POLICY "Landlords can create payments"
  ON payments FOR INSERT
  TO authenticated
  WITH CHECK (landlord_id = auth.uid());

-- Landlords can update payments for their properties
CREATE POLICY "Landlords can update payments"
  ON payments FOR UPDATE
  TO authenticated
  USING (landlord_id = auth.uid());

-- Landlords can delete payments for their properties
CREATE POLICY "Landlords can delete payments"
  ON payments FOR DELETE
  TO authenticated
  USING (landlord_id = auth.uid());

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_payments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW
  EXECUTE FUNCTION update_payments_updated_at();

-- =============================================
-- PAYMENT REMINDERS TABLE (Optional - for tracking sent reminders)
-- =============================================

CREATE TABLE IF NOT EXISTS payment_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES payments(id) ON DELETE CASCADE,
  reminder_type VARCHAR(30) NOT NULL, -- 'upcoming', 'due_today', 'overdue'
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  channel VARCHAR(20) DEFAULT 'in_app' -- 'email', 'sms', 'in_app'
);

-- Enable RLS
ALTER TABLE payment_reminders ENABLE ROW LEVEL SECURITY;

-- RLS Policies for payment_reminders
CREATE POLICY "Users can view own payment reminders"
  ON payment_reminders FOR SELECT
  TO authenticated
  USING (
    payment_id IN (
      SELECT id FROM payments WHERE tenant_id = auth.uid() OR landlord_id = auth.uid()
    )
  );

-- =============================================
-- HELPER FUNCTION: Generate monthly payments for a lease
-- =============================================

CREATE OR REPLACE FUNCTION generate_lease_payments(p_lease_id UUID)
RETURNS void AS $$
DECLARE
  v_lease RECORD;
  v_current_date DATE;
  v_payment_date DATE;
  v_period_start DATE;
  v_period_end DATE;
  v_period_label TEXT;
BEGIN
  -- Get lease details
  SELECT * INTO v_lease FROM leases WHERE id = p_lease_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lease not found';
  END IF;

  -- Start from lease start date
  v_current_date := v_lease.start_date;

  -- Generate payments for each month until end date (or 12 months if no end date)
  WHILE v_current_date <= COALESCE(v_lease.end_date, v_lease.start_date + INTERVAL '12 months') LOOP
    -- Calculate period
    v_period_start := DATE_TRUNC('month', v_current_date)::DATE;
    v_period_end := (DATE_TRUNC('month', v_current_date) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
    v_period_label := TO_CHAR(v_current_date, 'Month YYYY');

    -- Calculate due date for this month
    v_payment_date := v_period_start + (v_lease.due_day - 1);

    -- Check if payment already exists for this period
    IF NOT EXISTS (
      SELECT 1 FROM payments
      WHERE lease_id = p_lease_id
      AND period_start = v_period_start
      AND payment_type = 'rent'
    ) THEN
      -- Insert payment record
      INSERT INTO payments (
        lease_id, tenant_id, landlord_id, unit_id, property_id,
        amount, currency, payment_type,
        period_start, period_end, period_label, due_date,
        status
      ) VALUES (
        p_lease_id, v_lease.tenant_id, v_lease.landlord_id, v_lease.unit_id, v_lease.property_id,
        v_lease.monthly_rent, 'XAF', 'rent',
        v_period_start, v_period_end, TRIM(v_period_label), v_payment_date,
        CASE
          WHEN v_payment_date < CURRENT_DATE THEN 'overdue'
          ELSE 'pending'
        END
      );
    END IF;

    -- Move to next month
    v_current_date := v_current_date + INTERVAL '1 month';
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- TRIGGER: Auto-generate payments when lease becomes active
-- =============================================

CREATE OR REPLACE FUNCTION on_lease_activated()
RETURNS TRIGGER AS $$
BEGIN
  -- When lease status changes to 'active', generate payment records
  IF NEW.status = 'active' AND (OLD.status IS NULL OR OLD.status != 'active') THEN
    PERFORM generate_lease_payments(NEW.id);

    -- Also create security deposit payment if not exists
    IF NEW.security_deposit > 0 THEN
      INSERT INTO payments (
        lease_id, tenant_id, landlord_id, unit_id, property_id,
        amount, currency, payment_type,
        due_date, status, period_label
      )
      SELECT
        NEW.id, NEW.tenant_id, NEW.landlord_id, NEW.unit_id, NEW.property_id,
        NEW.security_deposit, 'XAF', 'deposit',
        NEW.start_date, 'pending', 'Security Deposit'
      WHERE NOT EXISTS (
        SELECT 1 FROM payments
        WHERE lease_id = NEW.id AND payment_type = 'deposit'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on leases table
DROP TRIGGER IF EXISTS lease_activated_trigger ON leases;
CREATE TRIGGER lease_activated_trigger
  AFTER UPDATE ON leases
  FOR EACH ROW
  EXECUTE FUNCTION on_lease_activated();

-- =============================================
-- CRON JOB: Update overdue payments (run daily via Supabase Edge Functions or external cron)
-- This is a helper function that can be called periodically
-- =============================================

CREATE OR REPLACE FUNCTION update_overdue_payments()
RETURNS void AS $$
BEGIN
  UPDATE payments
  SET status = 'overdue', updated_at = NOW()
  WHERE status = 'pending'
  AND due_date < CURRENT_DATE;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- VIEW: Payment summary for dashboards
-- =============================================

CREATE OR REPLACE VIEW payment_summary AS
SELECT
  landlord_id,
  COUNT(*) FILTER (WHERE status = 'paid') as total_paid_count,
  COUNT(*) FILTER (WHERE status = 'pending') as total_pending_count,
  COUNT(*) FILTER (WHERE status = 'overdue') as total_overdue_count,
  COALESCE(SUM(paid_amount) FILTER (WHERE status = 'paid'), 0) as total_collected,
  COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0) as total_pending,
  COALESCE(SUM(amount) FILTER (WHERE status = 'overdue'), 0) as total_overdue,
  COALESCE(SUM(paid_amount) FILTER (WHERE status = 'paid' AND DATE_TRUNC('month', paid_at) = DATE_TRUNC('month', CURRENT_DATE)), 0) as collected_this_month
FROM payments
GROUP BY landlord_id;

-- Grant access to the view
GRANT SELECT ON payment_summary TO authenticated;

-- =============================================
-- Done! Run this SQL in Supabase SQL Editor
-- =============================================
