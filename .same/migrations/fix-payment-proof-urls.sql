-- =====================================================
-- FIX: Convert full URLs to paths in payment_proofs table
-- The file_url should only store the path, not the full URL
-- =====================================================

-- Check current state (run this first to see the problem)
-- SELECT id, file_url FROM payment_proofs LIMIT 5;

-- Update file_url to remove the base URL and keep only the path
UPDATE payment_proofs
SET file_url = REGEXP_REPLACE(
  file_url,
  '^https?://[^/]+/storage/v1/object/public/payment-proofs/',
  '',
  'g'
)
WHERE file_url LIKE 'https://%' OR file_url LIKE 'http://%';

-- Verification: Check that all URLs are now paths
-- SELECT id, file_url FROM payment_proofs;
-- Should NOT start with http:// or https://
