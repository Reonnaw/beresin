// Browsers drop tabs and newlines from URLs, so "/\t/evil.com" would become "//evil.com".
const UNSAFE = /^\/\/|[\\\u0000-\u001f]/;

/** Accepts only same-origin paths, so ?next= cannot send users to another site. */
export function safeNextPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/") || UNSAFE.test(value)) {
    return fallback;
  }
  return value;
}

const AUTH_PAGE = /^\/(?:login|register)(?:[/?#]|$)/;

/**
 * Like safeNextPath, but never returns /login or /register: a signed-in user sent back to an auth page
 * is redirected again, which would loop forever.
 */
export function safeAuthNextPath(value: unknown, fallback = "/"): string {
  const path = safeNextPath(value, fallback);
  return AUTH_PAGE.test(path) ? fallback : path;
}
