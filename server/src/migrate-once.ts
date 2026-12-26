import "dotenv/config";
import { spawn } from "node:child_process";

const raw = process.env.DATABASE_URL;
if (!raw) {
  throw new Error("DATABASE_URL ausente");
}

const url = new URL(raw);
url.searchParams.delete("channel_binding");

const child = spawn(
  "npx.cmd",
  ["prisma", "migrate", "dev", "--name", "init"],
  {
    env: { ...process.env, DATABASE_URL: url.toString() },
    stdio: "inherit",
    shell: true,
  },
);

child.on("exit", (code) => {
  process.exit(code ?? 1);
});
