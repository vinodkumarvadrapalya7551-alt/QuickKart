import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, UserRole } from "@prisma/client";
import { z } from "zod";
import { normalizeIndianPhone } from "../src/lib/auth/phone";
import { hashPassword } from "../src/lib/auth/password";

dotenv.config({ path: ".env.local" });

async function main() {
  if (process.env.BOOTSTRAP_ADMIN_CONFIRM !== "CREATE_ADMIN_ACCOUNT") {
    throw new Error("Set BOOTSTRAP_ADMIN_CONFIRM=CREATE_ADMIN_ACCOUNT to continue");
  }
  const rawPhone = process.env.BOOTSTRAP_ADMIN_PHONE;
  const emailResult = z.string().trim().email().max(254).safeParse(process.env.BOOTSTRAP_ADMIN_EMAIL);
  const email = emailResult.success ? emailResult.data.toLowerCase() : undefined;
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const connectionString = process.env.DATABASE_URL;
  if (!rawPhone || !email || !password || !connectionString) {
    throw new Error("BOOTSTRAP_ADMIN_PHONE, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD, and DATABASE_URL are required");
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error("BOOTSTRAP_ADMIN_PASSWORD must contain 12 to 128 characters");
  }

  const phone = normalizeIndianPhone(rawPhone);
  const passwordHash = await hashPassword(password);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await prisma.user.upsert({
      where: { phone },
      update: { email, passwordHash, role: UserRole.ADMIN, mfaEnabled: false, mfaSecretEncrypted: null },
      create: { phone, email, passwordHash, role: UserRole.ADMIN },
    });
    console.info("Administrator account bootstrapped. Sign in with email/password and enroll MFA before use.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Admin bootstrap failed");
  process.exitCode = 1;
});
