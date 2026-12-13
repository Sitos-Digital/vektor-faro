import Link from "next/link";

import { marcarInstagramEnviado } from "@/acoes/instagram";
import { Cabecalho, Vazio } from "@/components/ui";
import { Icone } from "@/components/icones";
import { db } from "@/lib/db";

export const metadata = { title: "Fila Instagram" };
export const dynamic = "force-dynamic";

export default async function FilaInstagram() {
  const itens = await db.instagramQueue.findMany({
    where: { enviadoEm: null },
    orderBy: { criadoEm: "asc" },
    take: 200,
    include: {
      negocio: {
        select: {
          id: true,
          nome: true,
          instagram: true,
          cidade: true,
          previas: { orderBy: { criadoEm: "desc" }, take: 1, select: { slug: true, linkPublico: true } },
        },
      },
    },
  });

  return (
    <>
      <Cabecalho
        sobre="Operação"
        titulo="Fila Instagram"
        sub="DM sempre assistido: copie o texto, abra o print da prévia e marque como enviado depois de mandar no Instagram."
        acoes={<Link href="/esteira" className="btn btn-linha">Voltar à esteira</Link>}
      />

      {itens.length ? (
        <div className="grid gap-4">
          {itens.map((item) => {
            const previa = item.negocio.previas[0];
            const print = item.printUrl ?? previa?.linkPublico ?? (previa ? `/p/${previa.slug}` : null);
            return (
              <article key={item.id} className="flex flex-col gap-4 rounded-[16px] border border-linha bg-superficie p-4 shadow-[var(--sombra)] sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-tinta">{item.negocio.nome}</h2>
                    <p className="text-sm text-tinta-2">
                      {[item.negocio.cidade, item.negocio.instagram].filter(Boolean).join(" · ") || "Sem cidade/Instagram"}
                    </p>
                  </div>
                  <Link href={`/negocios/${item.negocio.id}`} className="btn btn-linha btn-sm">
                    Abrir ficha
                  </Link>
                </div>

                <textarea readOnly value={item.texto} rows={5} className="campo font-mono text-sm" aria-label="Copy do Instagram" />

                <div className="flex flex-wrap items-center gap-2">
                  {print ? (
                    <a href={print} target="_blank" rel="noreferrer" className="btn btn-linha btn-sm">
                      <Icone nome="link" /> Abrir print/prévia
                    </a>
                  ) : (
                    <span className="text-sm text-tinta-3">Sem prévia publicada para este lead.</span>
                  )}
                  <form action={marcarInstagramEnviado}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className="btn btn-acao btn-sm">Marcar como enviado</button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Vazio
          icone="instagram"
          titulo="Nada na fila"
          texto="Quando um lead ficar sem resposta no WhatsApp, o Agente de Copy enfileira a copy do Instagram aqui."
          acao={<Link href="/esteira" className="btn btn-acao btn-sm">Abrir a esteira</Link>}
        />
      )}
    </>
  );
}
