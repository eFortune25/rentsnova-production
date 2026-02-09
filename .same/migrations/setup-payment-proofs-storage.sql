-- =====================================================
-- SETUP: Payment Proofs Storage Bucket
-- Creates and configures the payment-proofs storage bucket
-- =====================================================

-- Create the payment-proofs bucket (if it doesn't exist)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-proofs',
  'payment-proofs',
  true, -- Make it public so we can view uploaded images
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];

-- =====================================================
-- STORAGE RLS POLICIES
-- =====================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Tenants can upload payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Users can view payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Landlords can view payment proofs for their properties" ON storage.objects;
DROP POLICY IF EXISTS "Tenants can view their own payment proofs" ON storage.objects;

-- Enable RLS on storage.objects (if not already enabled)
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Policy 1: Tenants can upload payment proofs to their own folder
CREATE POLICY "Tenants can upload payment proofs"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'payment-proofs'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy 2: Tenants can view their own payment proofs
CREATE POLICY "Tenants can view their own payment proofs"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'payment-proofs'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy 3: Landlords can view payment proofs for their properties
CREATE POLICY "Landlords can view payment proofs for their properties"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'payment-proofs'
  AND EXISTS (
    SELECT 1 FROM payment_proofs pp
    JOIN payments p ON p.id = pp.payment_id
    WHERE pp.file_url LIKE '%' || name || '%'
    AND p.landlord_id = auth.uid()
  )
);

-- Policy 4: Allow public read access (since bucket is public)
CREATE POLICY "Public read access for payment proofs"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'payment-proofs');

-- =====================================================
-- VERIFICATION
-- =====================================================
-- Check if bucket was created:
-- SELECT * FROM storage.buckets WHERE id = 'payment-proofs';

-- Check RLS policies:
-- SELECT * FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage';
