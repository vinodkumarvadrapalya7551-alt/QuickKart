import Redis from "ioredis";

const globalForRedis = globalThis as typeof globalThis & {
  quickkartRedis?: Redis;
};

export function getRedis(): Redis {
  if (globalForRedis.quickkartRedis) return globalForRedis.quickkartRedis;
  const url = process.env.REDIS_URL;
  if (!url) throw new Error("REDIS_URL is required");

  const redis = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 2000,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });
  if (process.env.NODE_ENV !== "production") globalForRedis.quickkartRedis = redis;
  return redis;
}
