import { Client } from "pg";

/**
 * Semáforo global do Chromium (D19/D37).
 *
 * O rastro e o sidecar usam a MESMA chave (`CHROMIUM_LOCK_KEY`) em
 * `pg_try_advisory_lock`. O lock é mantido enquanto o Chromium do rastro
 * estiver aberto; depois de RASTRO_IDLE_CLOSE_MS sem busca, o browser fecha
 * e libera a vez para a auditoria do sidecar.
 *
 * O sidecar replica esta chave em `sidecar/src/lib/chromium-lock.ts`.
 * Mudar a chave aqui exige mudar lá.
 */
export const CHROMIUM_LOCK_KEY = 0x56454b54; // "VEKT" — 1448565588

const TIMEOUT_PADRAO_MS = 15 * 60_000;

export type LockChromium = {
  release: () => Promise<void>;
};

export async function adquirirLockChromium(timeoutMs = TIMEOUT_PADRAO_MS): Promise<LockChromium> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.warn("[rastro] DATABASE_URL ausente: Chromium sem advisory lock global (modo local).");
    return { release: async () => undefined };
  }

  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: 5_000,
    application_name: "vektor-rastro-chromium-lock",
  });
  await client.connect();

  const limite = Date.now() + Math.max(1_000, timeoutMs);
  try {
    for (;;) {
      const { rows } = await client.query<{ ok: boolean }>(
        "select pg_try_advisory_lock($1::bigint) as ok",
        [CHROMIUM_LOCK_KEY],
      );
      if (rows[0]?.ok) break;
      if (Date.now() >= limite) throw new Error("timeout aguardando o lock global do Chromium");
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  } catch (erro) {
    await client.end().catch(() => undefined);
    throw erro;
  }

  let liberado = false;
  return {
    release: async () => {
      if (liberado) return;
      liberado = true;
      await client.query("select pg_advisory_unlock($1::bigint)", [CHROMIUM_LOCK_KEY]).catch(() => undefined);
      await client.end().catch(() => undefined);
    },
  };
}
