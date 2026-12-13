import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Token do link público de opt-out (D40): `<negocioId>.<hmac>`.
 * HMAC-SHA256 com APP_SECRET, base64url, 32 caracteres. O sidecar replica
 * este algoritmo em `sidecar/src/lib/optout.ts`; mudar aqui exige mudar lá.
 */
const SEPARADOR = ".";

function segredo(): string {
  return process.env.APP_SECRET?.trim() ?? "";
}

export function assinarOptOut(negocioId: string): string {
  const chave = segredo();
  if (!chave) throw new Error("APP_SECRET ausente: não é possível assinar o opt-out.");
  const assinatura = createHmac("sha256", chave).update(`optout:${negocioId}`).digest("base64url").slice(0, 32);
  return `${negocioId}${SEPARADOR}${assinatura}`;
}

export function verificarOptOut(token: string): string | null {
  const chave = segredo();
  if (!chave) return null;
  const corte = token.lastIndexOf(SEPARADOR);
  if (corte <= 0 || corte === token.length - 1) return null;
  const negocioId = token.slice(0, corte);
  const recebida = token.slice(corte + 1);
  if (!/^[a-z0-9]{1,64}$/i.test(negocioId)) return null;
  const esperada = createHmac("sha256", chave).update(`optout:${negocioId}`).digest("base64url").slice(0, 32);
  if (recebida.length !== esperada.length) return null;
  return timingSafeEqual(Buffer.from(recebida), Buffer.from(esperada)) ? negocioId : null;
}
