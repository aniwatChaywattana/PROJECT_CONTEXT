import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const schemaPath = path.resolve(__dirname, "..", "prisma", "schema.prisma");

const databaseUrl = (process.env.DATABASE_URL ?? "").trim();

if (
  !databaseUrl.startsWith("postgres://") &&
  !databaseUrl.startsWith("postgresql://")
) {
  console.error(
    [
      "[use-postgres] ERROR: DATABASE_URL must start with 'postgres://' or 'postgresql://' for Cloud/Vercel deployment.",
      `[use-postgres] Current DATABASE_URL: ${databaseUrl ? `"${databaseUrl.slice(0, 24)}..."` : "(not set)"}`,
      "[use-postgres] Fix: Set DATABASE_URL in Vercel -> Project Settings -> Environment Variables using your Neon or Supabase PostgreSQL connection string (e.g. postgresql://user:password@host/dbname?sslmode=require).",
      "[use-postgres] Note: For local development with SQLite, run `npm run dev` instead of `npm run vercel-build`.",
    ].join("\n")
  );
  process.exit(1);
}

if (!fs.existsSync(schemaPath)) {
  console.error(`[use-postgres] ERROR: Prisma schema not found at ${schemaPath}`);
  process.exit(1);
}

const originalSchema = fs.readFileSync(schemaPath, "utf8");

if (/datasource\s+db\s*\{[\s\S]*?provider\s*=\s*"postgresql"/.test(originalSchema)) {
  console.log(
    "[use-postgres] prisma/schema.prisma already uses provider = \"postgresql\"."
  );
  process.exit(0);
}

const sqliteProviderPattern = /provider\s*=\s*"sqlite"/;

if (!sqliteProviderPattern.test(originalSchema)) {
  console.error(
    '[use-postgres] ERROR: Could not find `provider = "sqlite"` in prisma/schema.prisma.'
  );
  process.exit(1);
}

const updatedSchema = originalSchema.replace(
  sqliteProviderPattern,
  'provider = "postgresql"'
);

fs.writeFileSync(schemaPath, updatedSchema, "utf8");
console.log(
  '[use-postgres] Switched prisma/schema.prisma datasource provider from "sqlite" to "postgresql".'
);
