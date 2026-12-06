import { getRedis } from "@/lib/redis";
import { ApiError } from "@/lib/api-error";

const incrementWithExpiry = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
return { count, redis.call("TTL", KEYS[1]) }
`;

type LocalRateLimit = { count: number; expiresAt: number };
const globalForRateLimits = globalThis as typeof globalThis & {
  quickkartLocalRateLimits?: Map<string, LocalRateLimit>;
};
const localRateLimits = globalForRateLimits.quickkartLocalRateLimits ??= new Map();
let warnedAboutLocalRateLimits = false;

function enforceLocalRateLimit(key: string, maximum: number, windowSeconds: number): void {
  const now = Date.now();
  for (const [entryKey, value] of localRateLimits) {
    if (value.expiresAt <= now) localRateLimits.delete(entryKey);
  }

  const current = localRateLimits.get(key);
  if (!current || current.expiresAt <= now) {
    localRateLimits.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return;
  }
  if (current.count >= maximum) {
    const retryAfter = Math.max(1, Math.ceil((current.expiresAt - now) / 1000));
    throw new ApiError(429, "RATE_LIMITED", `Try again in ${retryAfter} seconds`);
  }
  current.count += 1;
}

function enforceLocalDevelopmentRateLimit(key: string, maximum: number, windowSeconds: number): void {
  if (!warnedAboutLocalRateLimits) {
    console.warn("Redis is unavailable; development rate limits are process-local");
    warnedAboutLocalRateLimits = true;
  }
  enforceLocalRateLimit(key, maximum, windowSeconds);
}

export async function enforceRateLimit(
  key: string,
  maximum: number,
  windowSeconds: number,
): Promise<void> {
  let result: unknown;
  try {
    result = await getRedis().eval(incrementWithExpiry, 1, key, windowSeconds);
  } catch {
    if (process.env.NODE_ENV === "development") {
      enforceLocalDevelopmentRateLimit(key, maximum, windowSeconds);
      return;
    }
    throw new ApiError(503, "RATE_LIMIT_UNAVAILABLE", "Security service is temporarily unavailable");
  }

  if (!Array.isArray(result) || typeof result[0] !== "number") {
    if (process.env.NODE_ENV === "development") {
      enforceLocalDevelopmentRateLimit(key, maximum, windowSeconds);
      return;
    }
    throw new ApiError(503, "RATE_LIMIT_UNAVAILABLE", "Security service is temporarily unavailable");
  }
  if (result[0] > maximum) {
    const retryAfter = typeof result[1] === "number" ? result[1] : windowSeconds;
    throw new ApiError(429, "RATE_LIMITED", `Try again in ${Math.max(retryAfter, 1)} seconds`);
  }
}
