import { db } from "@/lib/db";
import { paginaSimples, respostaHtmlIsolada } from "@/lib/html-seguro";
import { registrarEvento } from "@/lib/negocios";
import { verificarOptOut } from "@/lib/optout";
import { temSiteProprio } from "@/lib/site";
import { hashSupressao, type TipoSupressao } from "@/lib/supressao";

export const dynamic = "force-dynamic";

/**
 * Opt-out público (D23/D40): um clique, sem login.
 * Grava o hash permanente de e-mail/telefone/domínio, pausa a conversa e
 * move o negócio para DESCARTADO. Repetir o clique é idempotente.
 */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const negocioId = verificarOptOut(token);
  if (!negocioId) {
    return respostaHtmlIsolada(
      paginaSimples("Link inválido", "Este link de descadastro não é válido. Se você não quer mais receber contato, responda o e-mail pedindo a remoção."),
      400,
    );
  }

  const negocio = await db.negocio.findUnique({
    where: { id: negocioId },
    select: { id: true, email: true, whatsapp: true, telefone: true, site: true, etapa: true },
  });
  if (!negocio) {
    return respostaHtmlIsolada(paginaSimples("Link inválido", "Não encontramos este cadastro."), 404);
  }

  const candidatos: Array<{ valor: string | null; tipo: TipoSupressao }> = [
    { valor: negocio.email, tipo: "email" },
    { valor: negocio.whatsapp, tipo: "telefone" },
    { valor: negocio.telefone, tipo: "telefone" },
  ];
  if (negocio.site && temSiteProprio(negocio.site)) candidatos.push({ valor: negocio.site, tipo: "dominio" });

  const hashes = new Set(
    candidatos
      .map(({ valor, tipo }) => hashSupressao(valor, tipo))
      .filter((hash): hash is string => Boolean(hash)),
  );

  for (const hashSha256 of hashes) {
    await db.suppressionHash.upsert({
      where: { hashSha256 },
      create: { hashSha256, motivo: "optout" },
      update: {},
    });
  }

  if (negocio.etapa !== "DESCARTADO") {
    await db.negocio.update({
      where: { id: negocio.id },
      data: { etapa: "DESCARTADO", etapaEm: new Date(), motivoDescarte: "outro", subestado: "optout", conversaPausada: true },
    });
    await registrarEvento({
      negocioId: negocio.id,
      agente: "API",
      agenteNome: "Opt-out público",
      tipo: "ETAPA_MUDOU",
      texto: "Opt-out pelo link público: contato removido e conversa pausada.",
    });
  }

  return respostaHtmlIsolada(
    paginaSimples("Pronto, você saiu", "Não vamos mais entrar em contato. Se quiser voltar a falar com a gente, é só responder ao nosso e-mail."),
    200,
  );
}
