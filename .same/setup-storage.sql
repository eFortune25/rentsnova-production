-- ============================================
-- RentsNova - Supabase Storage Setup
-- Run this in your Supabase SQL Editor
-- ============================================

-- Create storage bucket for property images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-images',
  'property-images',
  true,
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ============================================
-- Storage RLS Policies
-- ============================================

-- Allow anyone to view images (public bucket)
CREATE POLICY "Public Access" ON storage.objects
FOR SELECT
USING (bucket_id = 'property-images');

-- Allow authenticated users to upload images
CREATE POLICY "Authenticated Upload" ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'property-images');

-- Allow users to update their own uploads
CREATE POLICY "Owner Update" ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'property-images' AND owner = auth.uid())
WITH CHECK (bucket_id = 'property-images' AND owner = auth.uid());

-- Allow users to delete their own uploads
CREATE POLICY "Owner Delete" ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'property-images' AND owner = auth.uid());

-- ============================================
-- Done! Your storage bucket is ready.
-- ============================================
