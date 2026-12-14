import "server-only";

import { requestOrigin } from "@/lib/request-origin";

/**
 * This site's public origin, for links that leave the app (the QR code on a warranty card). NEXT_PUBLIC_SITE_URL wins
 * so a card printed from a preview deployment or localhost still points at the real site; without it the origin of the
 * current request is used.
 */
export async function siteUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  return (await requestOrigin()) ?? "http://localhost:3000";
}

export function warrantyUrl(origin: string, warrantyId: string): string {
  return `${origin}/garansi/${warrantyId}`;
}
