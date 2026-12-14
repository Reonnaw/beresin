import "server-only";

import { createClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Service-role client: it skips RLS, so it is for the Midtrans webhook and for warranty anchoring only (the webhook has no
 * signed-in user; anchoring runs after confirm_work_proof returned the caller's own warranty id).
 * Never pass it a request-controlled table or filter, and never import it from a page. The one user action that reaches it
 * is anchorWarranty (lib/blockchain/warranty-anchor.ts), which only ever receives an id the database just handed back.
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
