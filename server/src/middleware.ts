import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const rawSecret = process.env.JWT_SECRET;
if (!rawSecret) {
  throw new Error("JWT_SECRET não está definido em server/.env.");
}
// Atribuição a const separada garante que o tipo seja `string` (não `string | undefined`)
// dentro das funções definidas abaixo.
const jwtSecret: string = rawSecret;

export interface AuthRequest extends Request {
  userId: string;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Token ausente." });
    return;
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, jwtSecret) as { sub: string };
    (req as AuthRequest).userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Token inválido ou expirado." });
  }
}
