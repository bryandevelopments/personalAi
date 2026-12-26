import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const raw = process.env.DATABASE_URL;
if (!raw) {
  throw new Error("DATABASE_URL não está definida em server/.env.");
}

const url = new URL(raw);
url.searchParams.delete("channel_binding");

const sql = postgres(url.toString(), {
  ssl: "require",
  connect_timeout: 20,
  max: 1,
});

const migrationsDir = path.resolve("prisma/migrations");

await sql`
  CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" VARCHAR(36) PRIMARY KEY,
    "checksum" VARCHAR(64) NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "migration_name" VARCHAR(255) NOT NULL,
    "logs" TEXT,
    "rolled_back_at" TIMESTAMPTZ,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0
  )
`;

const applied = await sql<{ migration_name: string }[]>`
  SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL
`;
const appliedNames = new Set(applied.map((row) => row.migration_name));

const entries = (await readdir(migrationsDir, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

for (const name of entries) {
  if (appliedNames.has(name)) {
    console.log("já aplicada:", name);
    continue;
  }

  const filePath = path.join(migrationsDir, name, "migration.sql");
  const script = await readFile(filePath);
  const checksum = createHash("sha256").update(script).digest("hex");
  const id = randomUUID();

  await sql`
    INSERT INTO "_prisma_migrations" (
      id, checksum, migration_name, started_at, applied_steps_count
    ) VALUES (
      ${id}, ${checksum}, ${name}, now(), 0
    )
  `;

  try {
    await sql.unsafe(script.toString("utf8"));
    await sql`
      UPDATE "_prisma_migrations"
      SET finished_at = now(), applied_steps_count = 1
      WHERE id = ${id}
    `;
    console.log("aplicada:", name);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await sql`
      UPDATE "_prisma_migrations"
      SET logs = ${message}, rolled_back_at = now()
      WHERE id = ${id}
    `;
    throw error;
  }
}

await sql.end({ timeout: 5 });
