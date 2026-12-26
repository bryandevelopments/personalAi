import "dotenv/config";
import { neon } from "@neondatabase/serverless";

const raw = process.env.DATABASE_URL;
if (!raw) {
  throw new Error("DATABASE_URL ausente");
}

const withBinding = new URL(raw);
const without = new URL(raw);
without.searchParams.delete("channel_binding");

async function tryQuery(label: string, value: string) {
  try {
    const sql = neon(value);
    const rows = await sql`SELECT 1 AS ok`;
    console.log(label, "ok", rows[0]?.ok);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(label, "fail", message.split("\n")[0].slice(0, 400));
  }
}

await tryQuery("with_binding", withBinding.toString());
await tryQuery("without_binding", without.toString());
