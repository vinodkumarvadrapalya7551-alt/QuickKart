import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

dotenv.config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Read directly from process.env so `prisma generate` works in CI/Netlify builds
    // where DATABASE_URL may be absent. Commands that connect still need it.
    url: process.env.DATABASE_URL ?? "",
  },
});
