import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { enviarCorreo } from "./resend";

const correo = { para: "secreto@ejemplo.com", asunto: "Asunto privado", html: "<p>x</p>", texto: "x" };

describe("enviarCorreo", () => {
  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("BRIEFING_FROM_EMAIL", "a@b.com");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("envía con una señal de timeout", async () => {
    const fake = vi.fn(async (_u: unknown, init?: RequestInit) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return new Response("{}", { status: 200 });
    });
    vi.stubGlobal("fetch", fake);
    await enviarCorreo(correo);
    expect(fake).toHaveBeenCalledTimes(1);
  });

  it("un timeout lanza un error sin datos del correo", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new DOMException("The operation timed out secreto@ejemplo.com", "TimeoutError");
    });
    const err = await enviarCorreo(correo).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe("Resend no respondió a tiempo (timeout 10 s)");
    expect((err as Error).message).not.toContain("secreto");
  });

  it("un estado de error lanza solo el estado", async () => {
    vi.stubGlobal("fetch", async () => new Response("secreto@ejemplo.com", { status: 422 }));
    await expect(enviarCorreo(correo)).rejects.toThrow("Resend respondió 422");
  });
});
