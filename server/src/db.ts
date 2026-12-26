import "dotenv/config";
import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import ws from "ws";
import { PrismaClient } from "../generated/prisma/client.ts";

neonConfig.webSocketConstructor = ws;

function connectionStringForNeonDriver(raw: string): string {
  const url = new URL(raw);
  // O driver serverless do Neon fala WebSocket e rejeita channel_binding.
  url.searchParams.delete("channel_binding");
  return url.toString();
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL não está definida. Coloque a connection string do Neon em server/.env.",
  );
}

const adapter = new PrismaNeon({
  connectionString: connectionStringForNeonDriver(databaseUrl),
});

export const prisma = new PrismaClient({ adapter });
