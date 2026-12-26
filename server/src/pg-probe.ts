import "dotenv/config";
import net from "node:net";
import dns from "node:dns/promises";
import postgres from "postgres";

const raw = process.env.DATABASE_URL;
if (!raw) {
  throw new Error("DATABASE_URL ausente");
}

const url = new URL(raw);
const addresses = await dns.lookup(url.hostname, { all: true });

for (const address of addresses) {
  await new Promise<void>((resolve) => {
    const socket = net.connect({
      host: address.address,
      port: 5432,
      family: address.family,
      timeout: 5000,
    });
    socket.on("connect", () => {
      console.log("tcp", address.family, "open");
      socket.end();
      resolve();
    });
    socket.on("timeout", () => {
      console.log("tcp", address.family, "timeout");
      socket.destroy();
      resolve();
    });
    socket.on("error", (error) => {
      console.log("tcp", address.family, (error as NodeJS.ErrnoException).code ?? error.message);
      resolve();
    });
  });
}

url.searchParams.delete("channel_binding");

const sql = postgres(url.toString(), {
  ssl: "require",
  connect_timeout: 10,
  max: 1,
});

try {
  const rows = await sql`SELECT current_database() AS db, current_user AS "user"`;
  console.log("postgres.js", rows[0]?.db, rows[0]?.user);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.log("postgres.js fail", message.split("\n")[0].slice(0, 400));
} finally {
  await sql.end({ timeout: 5 });
}
