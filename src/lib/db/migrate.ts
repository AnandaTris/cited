/**
 * Applies src/lib/db/schema.sql. Run with `npm run migrate`.
 *
 * The schema is written to be idempotent (every statement is IF NOT EXISTS or
 * equivalent), so this is safe to run against an existing database and safe to
 * run on every deploy. There is no migration history table on purpose — at
 * this size, a single idempotent schema file is easier to reason about than a
 * chain of numbered migrations, and it cannot drift from what's checked in.
 *
 * When the first destructive change lands (a dropped column, a renamed table),
 * that trade-off stops holding and this should become a real migration runner.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { newConnection } from "./client";

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error(
      "DATABASE_URL is not set.\n\n" +
        "Create a Postgres database (Neon, Supabase, Railway, or local) and put its\n" +
        "connection string in .env.local, then run `npm run migrate` again.\n" +
        "Step-by-step instructions are in SETUP.md.",
    );
    process.exit(1);
  }

  const sql = newConnection();
  const schemaPath = join(process.cwd(), "src", "lib", "db", "schema.sql");
  const schema = readFileSync(schemaPath, "utf8");

  console.log(`Applying ${schemaPath} …`);

  try {
    // `simple: true` lets one call run the whole multi-statement file.
    await sql.unsafe(schema).simple();
    const [{ count }] = await sql<{ count: string }[]>`
      SELECT count(*)::text AS count
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `;
    console.log(`Done. ${count} tables in the public schema.`);
  } catch (error) {
    console.error("\nMigration failed:");
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

void main();
