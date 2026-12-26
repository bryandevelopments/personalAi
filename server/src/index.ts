import "dotenv/config";
import express from "express";
import cors from "cors";
import { prisma } from "./db.ts";
import { authRouter } from "./auth.ts";
import { sessionsRouter } from "./sessions.ts";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(cors());
app.use(express.json());

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "unavailable", database: "disconnected" });
  }
});

app.use("/auth", authRouter);
app.use("/sessions", sessionsRouter);

const server = app.listen(port, () => {
  console.log(`API disponível na porta ${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
  });
}
