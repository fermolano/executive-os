import { describe, expect, it } from "vitest";
import { generarToken, hashToken } from "./tokens";

describe("tokens de agente", () => {
  it("genera un token con el formato eos_agente_<43 caracteres base64url>", () => {
    expect(generarToken().token).toMatch(/^eos_agente_[A-Za-z0-9_-]{43}$/);
  });

  it("el hash es el sha256 en hex del token", () => {
    const { token, hash } = generarToken();
    expect(hash).toBe(hashToken(token));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("el prefijo son los primeros 16 caracteres", () => {
    const { token, prefijo } = generarToken();
    expect(prefijo).toBe(token.slice(0, 16));
  });

  it("dos llamadas producen tokens distintos", () => {
    expect(generarToken().token).not.toBe(generarToken().token);
  });
});
