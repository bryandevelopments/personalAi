import { prisma } from "./db.ts";

const rows = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
const tables = await prisma.$queryRaw<Array<{ table_name: string }>>`
  SELECT table_name::text AS table_name
  FROM information_schema.tables
  WHERE table_schema = 'public'
  ORDER BY table_name
`;

console.log("Neon respondeu:", rows[0]?.ok === 1 ? "ok" : rows);
console.log(
  "Tabelas public:",
  tables.map((table: { table_name: string }) => table.table_name).join(", ") || "(nenhuma)",
);

await prisma.$disconnect();
