import { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server-auth";
import { supabaseAdmin } from "@/lib/supabase/server";

export type AppUser = {
  id: string;
  full_name: string;
  email: string;
  is_platform_admin: boolean;
};

async function lookupAppUserByAuthId(authUserId: string): Promise<AppUser | null> {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("id, full_name, email, is_platform_admin")
    .eq("auth_user_id", authUserId)
    .single();

  if (error || !data) return null;
  return data;
}

/**
 * Server Component version — reads the session from cookies only. Use
 * this in pages/layouts, where there's no Authorization header to check.
 */
export async function getCurrentAppUser(): Promise<AppUser | null> {
  const supabase = createSupabaseServerClient();
  const {
    data: { user: authUser }
  } = await supabase.auth.getUser();

  if (!authUser) return null;
  return lookupAppUserByAuthId(authUser.id);
}

/**
 * API route version — checks for a Bearer token first, falls back to the
 * cookie session. This is what makes routes callable from both the web
 * app (cookies) and a future mobile app (Bearer token from the Supabase
 * session, no cookies involved) without any route-specific branching.
 *
 * A future React Native client calls Supabase's own auth methods to get
 * a session, then sends `Authorization: Bearer <session.access_token>`
 * on requests to these API routes — everything else about the route stays
 * the same.
 */
export async function getCurrentAppUserFromRequest(
  request: NextRequest
): Promise<AppUser | null> {
  const authHeader = request.headers.get("authorization");

  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length);
    const {
      data: { user: authUser }
    } = await supabaseAdmin.auth.getUser(token);

    if (!authUser) return null;
    return lookupAppUserByAuthId(authUser.id);
  }

  return getCurrentAppUser();
}

/**
 * True if `appUserId` is a manager for the given org, OR is the platform
 * admin (who counts as a manager everywhere, since they can see and do
 * everything).
 */
export async function isManager(appUserId: string, organizationId: string) {
  const { data: user } = await supabaseAdmin
    .from("users")
    .select("is_platform_admin")
    .eq("id", appUserId)
    .single();

  if (user?.is_platform_admin) return true;

  const { data } = await supabaseAdmin
    .from("memberships")
    .select("role")
    .eq("user_id", appUserId)
    .eq("organization_id", organizationId)
    .eq("role", "manager")
    .maybeSingle();

  return Boolean(data);
}
