-- =====================================================
-- UPDATE LEASES TABLE FOR PDF SIGNING WORKFLOW
-- =====================================================
-- This migration updates the leases table to support
-- proper PDF signing with stamped signatures
-- =====================================================

-- Step 1: Add new columns for PDF tracking
ALTER TABLE leases
ADD COLUMN IF NOT EXISTS original_pdf_url TEXT,
ADD COLUMN IF NOT EXISTS current_pdf_url TEXT;

-- Step 2: Migrate existing lease_document_url to original_pdf_url
UPDATE leases
SET original_pdf_url = lease_document_url
WHERE lease_document_url IS NOT NULL
  AND original_pdf_url IS NULL;

-- Step 3: Set current_pdf_url to original for unsigned leases
UPDATE leases
SET current_pdf_url = original_pdf_url
WHERE original_pdf_url IS NOT NULL
  AND current_pdf_url IS NULL
  AND (tenant_signed_at IS NULL OR landlord_signed_at IS NULL);

-- Step 4: Update status values to new naming convention
-- Map old statuses to new ones
UPDATE leases SET status = 'DRAFT' WHERE status = 'draft';
UPDATE leases SET status = 'SENT_TO_TENANT' WHERE status = 'pending_tenant_signature';
UPDATE leases SET status = 'TENANT_SIGNED' WHERE status = 'pending_landlord_signature';
UPDATE leases SET status = 'FULLY_SIGNED' WHERE status = 'active';

-- Step 5: Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_leases_status ON leases(status);
CREATE INDEX IF NOT EXISTS idx_leases_tenant_id ON leases(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leases_landlord_id ON leases(landlord_id);

-- Step 6: Add comment for documentation
COMMENT ON COLUMN leases.original_pdf_url IS 'Original PDF uploaded by landlord (never changes)';
COMMENT ON COLUMN leases.current_pdf_url IS 'Current version with signatures (updated after each signature)';
COMMENT ON COLUMN leases.status IS 'DRAFT, SENT_TO_TENANT, TENANT_SIGNED, FULLY_SIGNED';

-- Step 7: Display migration results
SELECT
  COUNT(*) FILTER (WHERE original_pdf_url IS NOT NULL) as leases_with_pdf,
  COUNT(*) FILTER (WHERE current_pdf_url IS NOT NULL) as leases_with_current_pdf,
  COUNT(*) FILTER (WHERE status = 'DRAFT') as draft_leases,
  COUNT(*) FILTER (WHERE status = 'SENT_TO_TENANT') as sent_to_tenant,
  COUNT(*) FILTER (WHERE status = 'TENANT_SIGNED') as tenant_signed,
  COUNT(*) FILTER (WHERE status = 'FULLY_SIGNED') as fully_signed
FROM leases;

-- =====================================================
-- STORAGE BUCKETS SETUP (run separately in Supabase)
-- =====================================================
-- Create storage buckets for lease PDFs
--
-- 1. Go to Supabase Dashboard > Storage
-- 2. Create buckets:
--    - leases_original (for uploaded PDFs)
--    - leases_signed (for signed PDFs)
--    - signatures (for signature images)
--
-- 3. Set bucket policies to allow authenticated access
-- =====================================================
