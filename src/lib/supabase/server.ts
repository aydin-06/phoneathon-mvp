import { createClient } from "@supabase/supabase-js";

// SERVER ONLY. Uses the service role key, which bypasses row-level
// security entirely — never import this file into a client component.
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
    // Next.js patches global fetch to cache with `force-cache` by default.
    // Every read here is live app data (leaderboard totals, donation
    // messages, call-list status) that must never be served stale — opt the
    // whole admin client out of the Data Cache.
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        fetch(input, { ...init, cache: "no-store" })
    }
  }
);
