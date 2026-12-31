import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase browser client (Client Components).
 * Memakai publishable/anon key yang aman terekspos ke browser.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
