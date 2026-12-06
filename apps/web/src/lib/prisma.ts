import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  quickkartPrisma?: PrismaClient;
};

export function getPrisma(): PrismaClient {
  if (globalForPrisma.quickkartPrisma) return globalForPrisma.quickkartPrisma;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to access the database");
  }

  const adapter = new PrismaPg({ connectionString });
  const client = new PrismaClient({ adapter });
  if (process.env.NODE_ENV !== "production") globalForPrisma.quickkartPrisma = client;
  return client;
}

export async function disconnectPrisma(): Promise<void> {
  await globalForPrisma.quickkartPrisma?.$disconnect();
}
