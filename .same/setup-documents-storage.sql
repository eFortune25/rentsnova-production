-- =====================================================
-- Setup Documents Storage Bucket
-- Run this in your Supabase SQL Editor
-- =====================================================

-- Create documents bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', true)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS for documents bucket
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view documents
CREATE POLICY "Public Access to Documents"
ON storage.objects FOR SELECT
USING (bucket_id = 'documents');

-- Policy: Landlords can upload documents
CREATE POLICY "Landlords can upload documents"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'documents' AND
  auth.role() = 'authenticated'
);

-- Policy: Users can update their own documents
CREATE POLICY "Users can update own documents"
ON storage.objects FOR UPDATE
USING (auth.uid()::text = owner)
WITH CHECK (bucket_id = 'documents');

-- Policy: Users can delete their own documents
CREATE POLICY "Users can delete own documents"
ON storage.objects FOR DELETE
USING (auth.uid()::text = owner AND bucket_id = 'documents');

-- Verify
SELECT * FROM storage.buckets WHERE id = 'documents';
