import "server-only";

import { createClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Service-role client: it skips RLS, so it is for the Midtrans webhook, for warranty anchoring, and for signing the links of
 * the proof photos on the public warranty page, and nothing else (the webhook and the public page have no signed-in user;
 * anchoring runs after confirm_work_proof returned the caller's own warranty id).
 * Never pass it a request-controlled table or filter, and never import it from a page. The public page uses it for Storage
 * signing only, with paths that get_public_warranty_media read from the database, never a value taken from the request.
 */
export function createAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceRoleKey) {
    throw new Error("Missing environment variable SUPABASE_SERVICE_ROLE_KEY. See .env.example.");
  }
  return createClient<Database>(env.supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
