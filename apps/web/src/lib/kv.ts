import { getPrisma } from "@/lib/prisma";
import { getRedis } from "@/lib/redis";

/**
 * Small key/value store used for sessions, carts, MFA enrollment and rate limits.
 * Uses Redis when REDIS_URL is configured, otherwise falls back to the Postgres "KvEntry" table.
 */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  ping(): Promise<void>;
  /** Atomically increments a counter; returns the new count and remaining TTL in seconds. */
  increment(key: string, windowSeconds: number): Promise<{ count: number; ttl: number }>;
}

const incrementWithExpiry = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
return { count, redis.call("TTL", KEYS[1]) }
`;

const redisStore: KeyValueStore = {
  async get(key) {
    return getRedis().get(key);
  },
  async set(key, value, ttlSeconds) {
    await getRedis().set(key, value, "EX", ttlSeconds);
  },
  async del(key) {
    await getRedis().del(key);
  },
  async ping() {
    await getRedis().ping();
  },
  async increment(key, windowSeconds) {
    const result = await getRedis().eval(incrementWithExpiry, 1, key, windowSeconds);
    if (!Array.isArray(result) || typeof result[0] !== "number") throw new Error("Unexpected rate limit result");
    return { count: result[0], ttl: typeof result[1] === "number" ? result[1] : windowSeconds };
  },
};

let lastCleanup = 0;
async function cleanupExpired(): Promise<void> {
  const now = Date.now();
  if (now - lastCleanup < 5 * 60 * 1000) return;
  lastCleanup = now;
  await getPrisma().$executeRaw`DELETE FROM "KvEntry" WHERE "expiresAt" IS NOT NULL AND "expiresAt" < NOW()`;
}

const postgresStore: KeyValueStore = {
  async get(key) {
    const rows = await getPrisma().$queryRaw<{ value: string }[]>`
      SELECT "value" FROM "KvEntry"
      WHERE "key" = ${key} AND ("expiresAt" IS NULL OR "expiresAt" > NOW())`;
    return rows[0]?.value ?? null;
  },
  async set(key, value, ttlSeconds) {
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    await getPrisma().$executeRaw`
      INSERT INTO "KvEntry" ("key", "value", "expiresAt") VALUES (${key}, ${value}, ${expiresAt})
      ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "expiresAt" = EXCLUDED."expiresAt"`;
    void cleanupExpired().catch(() => undefined);
  },
  async del(key) {
    await getPrisma().$executeRaw`DELETE FROM "KvEntry" WHERE "key" = ${key}`;
  },
  async ping() {
    await getPrisma().$queryRaw`SELECT 1 FROM "KvEntry" LIMIT 1`;
  },
  async increment(key, windowSeconds) {
    const expiresAt = new Date(Date.now() + windowSeconds * 1000);
    const rows = await getPrisma().$queryRaw<{ value: string; ttl: number }[]>`
      INSERT INTO "KvEntry" ("key", "value", "expiresAt") VALUES (${key}, '1', ${expiresAt})
      ON CONFLICT ("key") DO UPDATE SET
        "value" = CASE WHEN "KvEntry"."expiresAt" IS NOT NULL AND "KvEntry"."expiresAt" <= NOW()
          THEN '1' ELSE ("KvEntry"."value"::integer + 1)::text END,
        "expiresAt" = CASE WHEN "KvEntry"."expiresAt" IS NOT NULL AND "KvEntry"."expiresAt" <= NOW()
          THEN EXCLUDED."expiresAt" ELSE "KvEntry"."expiresAt" END
      RETURNING "value", GREATEST(1, CEIL(EXTRACT(EPOCH FROM ("expiresAt" - NOW()))))::integer AS ttl`;
    const row = rows[0];
    if (!row) throw new Error("Unexpected rate limit result");
    return { count: Number(row.value), ttl: Number(row.ttl) };
  },
};

export function getKv(): KeyValueStore {
  return process.env.REDIS_URL ? redisStore : postgresStore;
}
