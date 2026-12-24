const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_USER_IP = 5;
const MAX_ATTEMPTS_PER_IP = 25;

interface RateBucket {
  count: number;
  resetAt: number;
}

const userIpBuckets = new Map<string, RateBucket>();
const ipBuckets = new Map<string, RateBucket>();

function pruneExpired(now: number): void {
  if (userIpBuckets.size > 500) {
    for (const [key, bucket] of userIpBuckets) {
      if (bucket.resetAt <= now) userIpBuckets.delete(key);
    }
  }
  if (ipBuckets.size > 500) {
    for (const [key, bucket] of ipBuckets) {
      if (bucket.resetAt <= now) ipBuckets.delete(key);
    }
  }
}

function makeKey(ip: string, username: string): string {
  return `${ip.trim()}::${username.trim().toLowerCase()}`;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "127.0.0.1";
}

export function checkLoginRateLimit(
  ip: string,
  username: string
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  pruneExpired(now);

  const userKey = makeKey(ip, username);
  const userBucket = userIpBuckets.get(userKey);
  if (userBucket && userBucket.resetAt > now && userBucket.count >= MAX_ATTEMPTS_PER_USER_IP) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((userBucket.resetAt - now) / 1000)),
    };
  }

  const cleanIp = ip.trim();
  const ipBucket = ipBuckets.get(cleanIp);
  if (ipBucket && ipBucket.resetAt > now && ipBucket.count >= MAX_ATTEMPTS_PER_IP) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((ipBucket.resetAt - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

function incrementBucket(map: Map<string, RateBucket>, key: string, now: number): void {
  const existing = map.get(key);
  if (!existing || existing.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

export function recordLoginFailure(ip: string, username: string): void {
  const now = Date.now();
  incrementBucket(userIpBuckets, makeKey(ip, username), now);
  incrementBucket(ipBuckets, ip.trim(), now);
}

export function clearLoginFailures(ip: string, username: string): void {
  userIpBuckets.delete(makeKey(ip, username));
}

export function resetAllLoginRateLimits(): void {
  userIpBuckets.clear();
  ipBuckets.clear();
}
