import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://eefphmazezbfimmueeeh.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_bFC6SGZdrr98VBfTOLonNg_nTQwvKzX";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: true,
    persistSession: true,
  },
});
