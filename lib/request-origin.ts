import "server-only";

import { headers } from "next/headers";

/** This site's own origin, for links that come back from email. The Origin header is missing on some requests. */
export async function requestOrigin(): Promise<string | undefined> {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (origin) return origin;

  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  if (!host) return undefined;
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}
