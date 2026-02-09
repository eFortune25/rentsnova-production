-- ============================================
-- FIX: Payment Generation Missing Month Column
-- Run this in Supabase SQL Editor
-- ============================================

-- The trigger function is missing the 'month' column which is required
-- when payment_type = 'rent'. This script fixes the function.

-- First, let's drop the old function and recreate it with the month column
CREATE OR REPLACE FUNCTION generate_lease_payments(p_lease_id UUID)
RETURNS VOID AS $$
DECLARE
  v_lease RECORD;
  v_payment_date DATE;
  v_period_start DATE;
  v_period_end DATE;
  v_period_label TEXT;
  v_month TEXT;
  v_end_date DATE;
  v_due_day INTEGER;
  v_month_count INTEGER := 0;
  v_max_months INTEGER;
BEGIN
  -- Get lease details
  SELECT * INTO v_lease FROM leases WHERE id = p_lease_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lease not found: %', p_lease_id;
  END IF;

  -- Set due day (default to 1 if not set)
  v_due_day := COALESCE(v_lease.due_day, 1);

  -- Set end date (use 12 months from start if no end date)
  IF v_lease.end_date IS NULL THEN
    v_end_date := v_lease.start_date + INTERVAL '12 months';
    v_max_months := 12;
  ELSE
    v_end_date := v_lease.end_date;
    v_max_months := 999;
  END IF;

  -- Start from the first payment date
  v_payment_date := DATE_TRUNC('month', v_lease.start_date) + (v_due_day - 1);

  -- If due day already passed in start month, start from next month
  IF v_payment_date < v_lease.start_date THEN
    v_payment_date := v_payment_date + INTERVAL '1 month';
  END IF;

  -- Generate payments
  WHILE v_payment_date <= v_end_date AND v_month_count < v_max_months LOOP
    v_period_start := DATE_TRUNC('month', v_payment_date);
    v_period_end := (DATE_TRUNC('month', v_payment_date) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
    v_period_label := TO_CHAR(v_payment_date, 'Month YYYY') || ' Rent';
    v_month := TO_CHAR(v_payment_date, 'YYYY-MM');

    INSERT INTO payments (
      lease_id,
      tenant_id,
      landlord_id,
      unit_id,
      property_id,
      amount,
      currency,
      payment_type,
      month,
      period_start,
      period_end,
      period_label,
      due_date,
      status
    ) VALUES (
      p_lease_id,
      v_lease.tenant_id,
      v_lease.landlord_id,
      v_lease.unit_id,
      v_lease.property_id,
      v_lease.monthly_rent,
      'XAF',
      'rent',
      v_month,
      v_period_start,
      v_period_end,
      TRIM(v_period_label),
      v_payment_date,
      CASE WHEN v_payment_date < CURRENT_DATE THEN 'overdue' ELSE 'pending' END
    );

    v_payment_date := v_payment_date + INTERVAL '1 month';
    v_month_count := v_month_count + 1;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Also update the trigger function if it exists
CREATE OR REPLACE FUNCTION on_lease_activated()
RETURNS TRIGGER AS $$
BEGIN
  -- Only generate payments when status changes to 'active'
  IF NEW.status = 'active' AND (OLD.status IS NULL OR OLD.status != 'active') THEN
    PERFORM generate_lease_payments(NEW.id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Make sure the trigger exists
DROP TRIGGER IF EXISTS trigger_lease_activated ON leases;
CREATE TRIGGER trigger_lease_activated
  AFTER UPDATE ON leases
  FOR EACH ROW
  WHEN (NEW.status = 'active' AND (OLD.status IS DISTINCT FROM 'active'))
  EXECUTE FUNCTION on_lease_activated();

SELECT 'Payment generation function fixed!' AS status;
