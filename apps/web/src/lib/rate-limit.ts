import { getRedis } from "@/lib/redis";
import { ApiError } from "@/lib/api-error";

const incrementWithExpiry = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
return { count, redis.call("TTL", KEYS[1]) }
`;

export async function enforceRateLimit(
  key: string,
  maximum: number,
  windowSeconds: number,
): Promise<void> {
  let result: unknown;
  try {
    result = await getRedis().eval(incrementWithExpiry, 1, key, windowSeconds);
  } catch {
    throw new ApiError(503, "RATE_LIMIT_UNAVAILABLE", "Security service is temporarily unavailable");
  }

  if (!Array.isArray(result) || typeof result[0] !== "number") {
    throw new ApiError(503, "RATE_LIMIT_UNAVAILABLE", "Security service is temporarily unavailable");
  }
  if (result[0] > maximum) {
    const retryAfter = typeof result[1] === "number" ? result[1] : windowSeconds;
    throw new ApiError(429, "RATE_LIMITED", `Try again in ${Math.max(retryAfter, 1)} seconds`);
  }
}
