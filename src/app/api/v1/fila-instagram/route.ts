import { z } from "zod";

import { autorDe, corpo, ErroApi, ok, rota } from "@/lib/api";
import { db } from "@/lib/db";
import { registrarEvento } from "@/lib/negocios";

export const dynamic = "force-dynamic";

const incluir = {
  negocio: {
    select: {
      id: true,
      nome: true,
      instagram: true,
      cidade: true,
      etapa: true,
      subestado: true,
      previas: { orderBy: { criadoEm: "desc" as const }, take: 1, select: { slug: true, linkPublico: true } },
    },
  },
};

export const GET = rota(async () => {
  const itens = await db.instagramQueue.findMany({
    where: { enviadoEm: null },
    orderBy: { criadoEm: "asc" },
    take: 200,
    include: incluir,
  });
  return ok({ itens });
});

export const POST = rota(async (req, quem) => {
  const d = await corpo(req, z.object({
    negocioId: z.string().min(1),
    texto: z.string().trim().min(1).max(4000),
    printUrl: z.string().url().max(1000).nullish(),
  }));

  const negocio = await db.negocio.findUnique({ where: { id: d.negocioId }, select: { id: true, etapa: true } });
  if (!negocio) throw new ErroApi(404, "nao_encontrado", "Negócio não encontrado.");
  if (negocio.etapa === "DESCARTADO" || negocio.etapa === "FECHADO") {
    throw new ErroApi(409, "etapa_invalida", "Negócio descartado ou fechado não entra na fila do Instagram.");
  }

  const item = await db.instagramQueue.upsert({
    where: { negocioId: d.negocioId },
    create: { negocioId: d.negocioId, texto: d.texto, printUrl: d.printUrl ?? null },
    update: { texto: d.texto, printUrl: d.printUrl ?? null, enviadoEm: null },
  });
  await db.negocio.update({ where: { id: d.negocioId }, data: { subestado: "fila_instagram" } });
  await registrarEvento({
    negocioId: d.negocioId,
    ...autorDe(quem),
    tipo: "NOTA",
    texto: "Entrou na fila assistida do Instagram.",
  });

  return ok({ item }, 201);
});
