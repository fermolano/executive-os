import { createHash, randomBytes } from "node:crypto";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// El token en claro solo existe en el momento de crearlo; se guarda el hash.
// Los alcances van en la fila, no en el token: un solo token sirve para todo lo marcado.
export function generarToken(): { token: string; hash: string; prefijo: string } {
  const token = `eos_agente_${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashToken(token), prefijo: token.slice(0, 16) };
}
