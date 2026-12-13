import { z } from "zod";

import { autorDe, corpo, ErroApi, ok, rota } from "@/lib/api";
import { db } from "@/lib/db";
import { registrarEvento } from "@/lib/negocios";

export const dynamic = "force-dynamic";

export const PATCH = rota<{ id: string }>(async (req, quem, { id }) => {
  const { enviado } = await corpo(req, z.object({ enviado: z.boolean() }));
  const item = await db.instagramQueue.findUnique({ where: { id } });
  if (!item) throw new ErroApi(404, "nao_encontrado", "Item da fila não encontrado.");

  if (!enviado) {
    const devolvido = await db.instagramQueue.update({ where: { id }, data: { enviadoEm: null } });
    return ok({ item: devolvido });
  }
  if (item.enviadoEm) return ok({ item });

  const agora = new Date();
  const atualizado = await db.instagramQueue.update({ where: { id }, data: { enviadoEm: agora } });
  await db.negocio.update({ where: { id: item.negocioId }, data: { subestado: "sem_resposta" } });
  await registrarEvento({
    negocioId: item.negocioId,
    ...autorDe(quem),
    tipo: "MENSAGEM_ENVIADA",
    texto: "DM do Instagram marcada como enviada na fila assistida.",
  });

  return ok({ item: atualizado });
});
