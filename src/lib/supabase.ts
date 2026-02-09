import { createClient } from '@supabase/supabase-js';

// Read environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Check if Supabase is configured
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Helper to check if we should use mock data
export const useMockData = !isSupabaseConfigured;

// Log configuration status with detailed info
if (!isSupabaseConfigured) {
  const missingVars: string[] = [];
  if (!supabaseUrl) missingVars.push('VITE_SUPABASE_URL');
  if (!supabaseAnonKey) missingVars.push('VITE_SUPABASE_ANON_KEY');

  console.error(
    `[RentsNova] ⚠️ SUPABASE NOT CONFIGURED - Using mock data!\n` +
    `Missing environment variables: ${missingVars.join(', ')}\n\n` +
    `To fix this:\n` +
    `1. For local development: Create .env file with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY\n` +
    `2. For Netlify: Go to Site Settings → Environment Variables → Add the variables\n` +
    `3. Redeploy after adding the variables`
  );

  // Show visible warning in development
  if (typeof window !== 'undefined' && import.meta.env.DEV) {
    console.warn('%c[MOCK MODE] Real Supabase auth disabled. Set env vars to enable.',
      'background: #ff6600; color: white; padding: 4px 8px; border-radius: 4px; font-weight: bold;');
  }
} else {
  console.log('[RentsNova] ✅ Supabase configured:', supabaseUrl?.substring(0, 30) + '...');
}

// Create Supabase client
// Use placeholder values if not configured (for mock mode)
// biome-ignore lint/suspicious/noExplicitAny: Supabase types will be generated when database is set up
export const supabase = createClient<any>(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    },
  }
);
