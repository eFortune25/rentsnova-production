/**
 * Storage Service
 * Handles file uploads to Supabase Storage
 */

import { supabase, useMockData } from '@/lib/supabase';

const BUCKET_NAME = 'property-images';

export interface UploadResult {
  url: string | null;
  error: string | null;
}

class StorageService {
  /**
   * Upload a file to Supabase Storage
   */
  async uploadImage(
    file: File,
    folder = 'properties'
  ): Promise<UploadResult> {
    // For mock data mode, convert to base64
    if (useMockData) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64 = event.target?.result as string;
          resolve({ url: base64, error: null });
        };
        reader.onerror = () => {
          resolve({ url: null, error: 'Failed to read file' });
        };
        reader.readAsDataURL(file);
      });
    }

    try {
      // Generate a unique filename
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;

      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (error) {
        console.error('[StorageService] Upload error:', error);
        return { url: null, error: error.message };
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(data.path);

      return { url: urlData.publicUrl, error: null };
    } catch (err) {
      console.error('[StorageService] Unexpected error:', err);
      return { url: null, error: 'Failed to upload image' };
    }
  }

  /**
   * Upload multiple images
   */
  async uploadImages(
    files: File[],
    folder = 'properties'
  ): Promise<{ urls: string[]; errors: string[] }> {
    const results = await Promise.all(
      files.map((file) => this.uploadImage(file, folder))
    );

    return {
      urls: results.filter((r) => r.url).map((r) => r.url as string),
      errors: results.filter((r) => r.error).map((r) => r.error as string),
    };
  }

  /**
   * Upload video to Supabase Storage
   */
  async uploadVideo(
    file: File,
    folder = 'videos'
  ): Promise<UploadResult> {
    // For mock data mode, convert to base64
    if (useMockData) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64 = event.target?.result as string;
          resolve({ url: base64, error: null });
        };
        reader.onerror = () => {
          resolve({ url: null, error: 'Failed to read file' });
        };
        reader.readAsDataURL(file);
      });
    }

    try {
      // Generate a unique filename
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'mp4';
      const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;

      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (error) {
        console.error('[StorageService] Video upload error:', error);
        return { url: null, error: error.message };
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(data.path);

      return { url: urlData.publicUrl, error: null };
    } catch (err) {
      console.error('[StorageService] Unexpected video error:', err);
      return { url: null, error: 'Failed to upload video' };
    }
  }

  /**
   * Delete a file from Supabase Storage
   */
  async deleteFile(url: string): Promise<{ error: string | null }> {
    if (useMockData) {
      return { error: null };
    }

    try {
      // Extract path from URL
      const urlObj = new URL(url);
      const pathMatch = urlObj.pathname.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)/);

      if (!pathMatch) {
        return { error: 'Invalid storage URL' };
      }

      const [, bucket, path] = pathMatch;

      const { error } = await supabase.storage
        .from(bucket)
        .remove([path]);

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    } catch (err) {
      console.error('[StorageService] Delete error:', err);
      return { error: 'Failed to delete file' };
    }
  }
}

export const storageService = new StorageService();
