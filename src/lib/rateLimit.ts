/**
 * Fixed-window, in-memory rate limiter.
 *
 * Per-process: on Vercel each serverless instance keeps its own Map, so the
 * effective limit is (limit x warm instances) and counters reset on a cold
 * start. That's acceptable for local dev and a single-team pilot — it stops
 * a script hammering an endpoint from one IP, which is the point.
 *
 * Before scale, replace the body of `rateLimit()` with an Upstash
 * sliding-window limiter (@upstash/ratelimit + a Vercel KV / Upstash Redis
 * store, provisioned once the app has a Vercel project). Keep the signature
 * and the fail-open behaviour — the call sites don't change.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

// Periodically drop expired buckets so a spray of unique keys can't grow
// the Map without bound.
let lastSweep = 0;
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export type RateLimitResult = {
  ok: boolean;
  limit: number;
  remaining: number;
  resetAt: number; // epoch ms
  retryAfterSeconds: number;
};

/**
 * Count one hit against `key`. Never throws — a limiter failure must never
 * block a real request (fail open).
 */
export function rateLimit(
  key: string,
  opts: { limit: number; windowMs: number }
): RateLimitResult {
  const { limit, windowMs } = opts;
  const now = Date.now();

  try {
    sweep(now);

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    return {
      ok: bucket.count <= limit,
      limit,
      remaining: Math.max(0, limit - bucket.count),
      resetAt: bucket.resetAt,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
    };
  } catch {
    return {
      ok: true,
      limit,
      remaining: limit,
      resetAt: now + windowMs,
      retryAfterSeconds: 0
    };
  }
}

/** Best-effort client IP from the platform's forwarding headers. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
