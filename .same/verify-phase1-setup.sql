-- ============================================================================
-- PHASE 1 PAYMENT SYSTEM - VERIFICATION SCRIPT
-- ============================================================================
-- Run each section separately in Supabase SQL Editor
-- Compare your results with the expected results documented below
-- ============================================================================

-- ============================================================================
-- STEP 1: VERIFY DATABASE MIGRATION
-- ============================================================================

-- Query 1.1: Check if payment_proofs table exists with correct columns
-- Expected: Should return 7 rows (columns)
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'payment_proofs'
ORDER BY ordinal_position;

-- EXPECTED RESULT:
-- column_name              | data_type                   | is_nullable | column_default
-- -------------------------+-----------------------------+-------------+---------------------------
-- id                       | uuid                        | NO          | gen_random_uuid()
-- payment_id               | uuid                        | NO          | (null)
-- uploaded_by              | uuid                        | NO          | (null)
-- file_url                 | text                        | NO          | (null)
-- file_name                | text                        | NO          | (null)
-- notes                    | text                        | YES         | (null)
-- uploaded_at              | timestamp with time zone    | NO          | now()


-- Query 1.2: Check new columns added to payments table
-- Expected: Should return 5 rows (new columns)
SELECT
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'payments'
  AND column_name IN ('proof_count', 'last_proof_uploaded_at', 'reviewed_by', 'reviewed_at', 'rejection_reason')
ORDER BY column_name;

-- EXPECTED RESULT:
-- column_name              | data_type                   | is_nullable | column_default
-- -------------------------+-----------------------------+-------------+---------------------------
-- last_proof_uploaded_at   | timestamp with time zone    | YES         | (null)
-- proof_count              | integer                     | YES         | 0
-- rejection_reason         | text                        | YES         | (null)
-- reviewed_at              | timestamp with time zone    | YES         | (null)
-- reviewed_by              | uuid                        | YES         | (null)


-- Query 1.3: Verify payment status constraint includes new statuses
-- Expected: Should show constraint with all 7 statuses
SELECT
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'public.payments'::regclass
  AND conname LIKE '%status%';

-- EXPECTED RESULT:
-- Should include: 'pending', 'paid', 'overdue', 'cancelled', 'proof_uploaded', 'approved', 'rejected'


-- Query 1.4: Check RLS policies on payments table
-- Expected: Should show multiple policies including Phase 1 policies
SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual IS NOT NULL AS has_using_clause,
    with_check IS NOT NULL AS has_with_check_clause
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'payments'
ORDER BY policyname;

-- EXPECTED RESULT:
-- Should include policies like:
-- - tenant_view_own_payments
-- - landlord_view_property_payments
-- - tenant_update_own_payments (for proof uploads)
-- - landlord_update_property_payments (for approvals)


-- Query 1.5: Check RLS policies on payment_proofs table
-- Expected: Should show 4 policies
SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'payment_proofs'
ORDER BY policyname;

-- EXPECTED RESULT:
-- Should include:
-- - tenant_insert_payment_proof
-- - tenant_view_own_payment_proofs
-- - landlord_view_property_payment_proofs
-- - admin_manage_payment_proofs


-- ============================================================================
-- STEP 2: VERIFY STORAGE BUCKET
-- ============================================================================

-- Query 2.1: Check if payment-proofs bucket exists with correct settings
-- Expected: Should return 1 row
SELECT
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
FROM storage.buckets
WHERE name = 'payment-proofs';

-- EXPECTED RESULT:
-- id              | name            | public | file_size_limit | allowed_mime_types
-- ----------------+-----------------+--------+-----------------+------------------------------------------------
-- payment-proofs  | payment-proofs  | false  | 10485760        | {image/jpeg,image/png,image/jpg,application/pdf}


-- ============================================================================
-- STEP 3: VERIFY STORAGE POLICIES
-- ============================================================================

-- Query 3.1: Check storage policies for payment-proofs bucket
-- Expected: Should return 4 policies
SELECT
    policyname,
    cmd,
    CASE
        WHEN qual IS NOT NULL THEN 'Yes'
        ELSE 'No'
    END AS has_conditions
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND policyname LIKE '%payment_proof%'
ORDER BY policyname;

-- EXPECTED RESULT:
-- Should include:
-- - tenant_upload_payment_proof (INSERT)
-- - tenant_view_own_payment_proof (SELECT)
-- - landlord_view_property_payment_proof (SELECT)
-- - admin_manage_payment_proof (ALL)


-- ============================================================================
-- STEP 4: VERIFY HELPER FUNCTIONS
-- ============================================================================

-- Query 4.1: Check if helper function exists
-- Expected: Should return 1 row
SELECT
    routine_name,
    routine_type,
    data_type AS return_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name = 'generate_payment_schedule_for_lease'
ORDER BY routine_name;

-- EXPECTED RESULT:
-- routine_name                        | routine_type | return_type
-- ------------------------------------+--------------+-------------
-- generate_payment_schedule_for_lease | FUNCTION     | void


-- ============================================================================
-- STEP 5: QUICK HEALTH CHECK
-- ============================================================================

-- Query 5.1: Count existing payments by status
-- This shows if any payments exist and their current statuses
SELECT
    status,
    COUNT(*) as count
FROM payments
GROUP BY status
ORDER BY status;

-- Query 5.2: Check if any payment proofs have been uploaded
SELECT
    COUNT(*) as total_proofs,
    COUNT(DISTINCT payment_id) as payments_with_proofs
FROM payment_proofs;

-- Query 5.3: Sample payment with proof data (if any exist)
SELECT
    p.id,
    p.status,
    p.amount,
    p.due_date,
    p.proof_count,
    p.last_proof_uploaded_at,
    pp.file_name,
    pp.uploaded_at
FROM payments p
LEFT JOIN payment_proofs pp ON p.id = pp.payment_id
WHERE p.proof_count > 0
LIMIT 5;


-- ============================================================================
-- VERIFICATION CHECKLIST
-- ============================================================================
-- After running all queries, check:
--
-- ✅ Query 1.1: payment_proofs table has 7 columns
-- ✅ Query 1.2: payments table has 5 new columns
-- ✅ Query 1.3: status constraint includes all 7 statuses
-- ✅ Query 1.4: payments table has RLS policies
-- ✅ Query 1.5: payment_proofs table has 4 RLS policies
-- ✅ Query 2.1: payment-proofs bucket exists (10MB limit, not public)
-- ✅ Query 3.1: storage has 4 policies for payment-proofs
-- ✅ Query 4.1: generate_payment_schedule_for_lease function exists
--
-- If any check fails, you need to run the migration script:
-- File: .same/migrations/phase1-payment-system.sql
-- ============================================================================
