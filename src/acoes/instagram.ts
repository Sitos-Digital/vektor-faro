"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { registrarEvento } from "@/lib/negocios";
import { exigirUsuario } from "@/lib/sessao";

/** Marca o DM do Instagram como enviado (D6: sempre assistido por humano). */
export async function marcarInstagramEnviado(form: FormData) {
  const usuario = await exigirUsuario();
  const id = String(form.get("id") ?? "").trim();
  if (!id) return;

  const item = await db.instagramQueue.findUnique({ where: { id }, select: { negocioId: true, enviadoEm: true } });
  if (!item || item.enviadoEm) return;

  await db.instagramQueue.update({ where: { id }, data: { enviadoEm: new Date() } });
  await db.negocio.update({ where: { id: item.negocioId }, data: { subestado: "sem_resposta" } });
  await registrarEvento({
    negocioId: item.negocioId,
    agente: "VOCE",
    agenteNome: usuario.nome,
    tipo: "MENSAGEM_ENVIADA",
    texto: "DM do Instagram marcada como enviada na fila assistida.",
  });

  revalidatePath("/instagram");
  revalidatePath("/esteira");
}
