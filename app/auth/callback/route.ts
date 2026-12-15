import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";

/** Target of our email links (confirmation, password reset) and of Google sign-in: trades the one-time code for a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  // Only Google sign-in comes back with next=/login...; a cancelled consent screen arrives without a code.
  const failed =
    next === "/reset-password"
      ? "/forgot-password?error=link"
      : next.startsWith("/login")
        ? "/login?error=oauth"
        : "/login?error=confirmation";
  return NextResponse.redirect(`${origin}${failed}`);
}
