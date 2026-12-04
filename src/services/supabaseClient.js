import { createClient } from '@supabase/supabase-js';

/**
 * Phase 2 Supabase Client Configuration
 *
 * In Phase 1 (Frontend MVP), the app runs on MockLocalRepository so all flows can be
 * tested immediately with zero backend dependencies. To switch to Supabase in Phase 2,
 * set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in `.env` and enable SupabaseRepository.
 */
const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
