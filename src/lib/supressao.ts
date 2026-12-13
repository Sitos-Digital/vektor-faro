import { createHash } from "node:crypto";

import { normalizarNumero } from "@/lib/telefone";

/** Tipos de identificador que viram hash de supressão permanente (D23/D40). */
export type TipoSupressao = "email" | "telefone" | "dominio";

/**
 * Normaliza antes do SHA-256. O sidecar precisa usar exatamente estas regras:
 * - e-mail: trim + minúsculas;
 * - telefone: dígitos com DDI (normalizarNumero do Faro);
 * - domínio: host sem protocolo, path ou www.
 */
export function normalizarSupressao(valor: string | null | undefined, tipo: TipoSupressao): string | null {
  const bruto = (valor ?? "").trim();
  if (!bruto) return null;

  if (tipo === "email") return bruto.toLowerCase();
  if (tipo === "telefone") return normalizarNumero(bruto);

  try {
    const url = new URL(/^[a-z]+:\/\//i.test(bruto) ? bruto : `https://${bruto}`);
    return url.hostname.replace(/^www\./i, "").toLowerCase() || null;
  } catch {
    return null;
  }
}

export function hashSupressao(valor: string | null | undefined, tipo: TipoSupressao): string | null {
  const normalizado = normalizarSupressao(valor, tipo);
  return normalizado ? createHash("sha256").update(normalizado).digest("hex") : null;
}
