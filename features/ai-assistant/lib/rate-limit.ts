export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };

export type RateLimiter = {
  check: (key: string, now?: number) => RateLimitResult;
};

const MAX_TRACKED_KEYS = 5_000;

/**
 * Sliding-window limiter kept in process memory. Good enough for one Node process on one VM;
 * counters reset on restart and are not shared between instances.
 */
export function createRateLimiter({ max, windowMs }: { max: number; windowMs: number }): RateLimiter {
  const hits = new Map<string, number[]>();

  return {
    check(key, now = Date.now()) {
      const cutoff = now - windowMs;
      const recent = (hits.get(key) ?? []).filter((time) => time > cutoff);

      if (recent.length >= max) {
        hits.set(key, recent);
        const oldest = recent[0] ?? now;
        return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
      }

      recent.push(now);
      hits.set(key, recent);

      if (hits.size > MAX_TRACKED_KEYS) {
        for (const [otherKey, times] of hits) {
          if (times.every((time) => time <= cutoff)) hits.delete(otherKey);
        }
      }
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}
