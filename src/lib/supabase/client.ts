import { createBrowserClient } from "@supabase/ssr";

// Uses @supabase/ssr's browser client (not plain createClient from
// supabase-js) so cookie storage matches src/lib/supabase/server-auth.ts
// and src/middleware.ts exactly. This matters: OAuth (Google/Apple) and
// magic-link both use the PKCE code-exchange flow, which requires the
// browser and server to read/write the same cookie the same way — a
// mismatch here is a common source of "login works but session is empty
// on the server" bugs. (Currently Google is the only OAuth provider;
// Apple is on the roadmap — same code path when it's added.)
export const supabaseBrowser = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
