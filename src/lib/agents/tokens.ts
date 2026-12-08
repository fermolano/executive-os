import { createHash, randomBytes } from "node:crypto";
import type { Permiso } from "./tipos";

export type { Permiso } from "./tipos";

const ETIQUETA: Record<Permiso, string> = {
  "capture:write": "capture",
  "briefing:read": "briefing",
};

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// El token en claro solo existe en el momento de crearlo; se guarda el hash.
export function generarToken(permiso: Permiso): { token: string; hash: string; prefijo: string } {
  const token = `eos_${ETIQUETA[permiso]}_${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashToken(token), prefijo: token.slice(0, 16) };
}
