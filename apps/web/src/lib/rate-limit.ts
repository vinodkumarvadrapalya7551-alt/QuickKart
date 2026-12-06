import { getKv } from "@/lib/kv";
import { ApiError } from "@/lib/api-error";

export async function enforceRateLimit(
  key: string,
  maximum: number,
  windowSeconds: number,
): Promise<void> {
  let result: { count: number; ttl: number };
  try {
    result = await getKv().increment(`ratelimit:${key}`, windowSeconds);
  } catch {
    throw new ApiError(503, "RATE_LIMIT_UNAVAILABLE", "Security service is temporarily unavailable");
  }

  if (result.count > maximum) {
    throw new ApiError(429, "RATE_LIMITED", `Try again in ${Math.max(result.ttl, 1)} seconds`);
  }
}
