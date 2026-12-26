import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.ts";
import { requireAuth, type AuthRequest } from "./middleware.ts";
import type { Request } from "express";

export const sessionsRouter = Router();

sessionsRouter.use(requireAuth);

function sessionId(req: Request): string {
  const id = req.params["id"];
  return Array.isArray(id) ? id[0]! : (id as string);
}

// Lista todas as conversas do usuário (mais recentes primeiro)
sessionsRouter.get("/", async (req, res) => {
  const userId = (req as AuthRequest).userId;
  const sessions = await prisma.session.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, createdAt: true, updatedAt: true },
  });
  res.json(sessions);
});

// Cria uma nova conversa
sessionsRouter.post("/", async (req, res) => {
  const userId = (req as AuthRequest).userId;
  const parsed = z.object({ title: z.string().min(1).max(200).optional() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos.", details: parsed.error.flatten() });
    return;
  }

  const session = await prisma.session.create({
    data: { userId, title: parsed.data.title ?? "Nova conversa" },
    select: { id: true, title: true, createdAt: true, updatedAt: true },
  });
  res.status(201).json(session);
});

// Renomeia uma conversa
sessionsRouter.patch("/:id", async (req: Request, res) => {
  const userId = (req as AuthRequest).userId;
  const id = sessionId(req);

  const parsed = z.object({ title: z.string().min(1).max(200) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos.", details: parsed.error.flatten() });
    return;
  }

  const session = await prisma.session.findUnique({ where: { id } });
  if (!session || session.userId !== userId) {
    res.status(404).json({ error: "Conversa não encontrada." });
    return;
  }

  const updated = await prisma.session.update({
    where: { id },
    data: { title: parsed.data.title },
    select: { id: true, title: true, createdAt: true, updatedAt: true },
  });
  res.json(updated);
});

// Apaga uma conversa e suas mensagens
sessionsRouter.delete("/:id", async (req: Request, res) => {
  const userId = (req as AuthRequest).userId;
  const id = sessionId(req);

  const session = await prisma.session.findUnique({ where: { id } });
  if (!session || session.userId !== userId) {
    res.status(404).json({ error: "Conversa não encontrada." });
    return;
  }

  await prisma.session.delete({ where: { id } });
  res.status(204).end();
});

// Lista mensagens de uma conversa
sessionsRouter.get("/:id/messages", async (req: Request, res) => {
  const userId = (req as AuthRequest).userId;
  const id = sessionId(req);

  const session = await prisma.session.findUnique({ where: { id } });
  if (!session || session.userId !== userId) {
    res.status(404).json({ error: "Conversa não encontrada." });
    return;
  }

  const messages = await prisma.message.findMany({
    where: { sessionId: id },
    orderBy: { createdAt: "asc" },
    select: { id: true, role: true, text: true, createdAt: true },
  });
  res.json(messages);
});

// Salva uma mensagem em uma conversa
const messageSchema = z.object({
  role: z.enum(["USER", "ASSISTANT"]),
  text: z.string().min(1),
});

sessionsRouter.post("/:id/messages", async (req: Request, res) => {
  const userId = (req as AuthRequest).userId;
  const id = sessionId(req);

  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos.", details: parsed.error.flatten() });
    return;
  }

  const session = await prisma.session.findUnique({ where: { id } });
  if (!session || session.userId !== userId) {
    res.status(404).json({ error: "Conversa não encontrada." });
    return;
  }

  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: { sessionId: id, role: parsed.data.role, text: parsed.data.text },
      select: { id: true, role: true, text: true, createdAt: true },
    }),
    prisma.session.update({
      where: { id },
      data: { updatedAt: new Date() },
    }),
  ]);

  res.status(201).json(message);
});
