import { ApiError } from "@google/genai";
import { describe, expect, it } from "vitest";
import {
  MAX_REINTENTOS,
  PRESUPUESTO_MAX_MS,
  TIMEOUT_MS,
  crearProveedorGemini,
  mapearRespuesta,
  type GeminiClient,
} from "./gemini";

describe("presupuesto de tiempo de Gemini", () => {
  it("timeout x (reintentos + 1) queda bajo el presupuesto (maxDuration de la ruta es 60 s)", () => {
    expect(TIMEOUT_MS * (MAX_REINTENTOS + 1)).toBeLessThan(PRESUPUESTO_MAX_MS);
    expect(PRESUPUESTO_MAX_MS).toBeLessThan(60_000);
  });
});

describe("mapearRespuesta", () => {
  const usage = { promptTokenCount: 10, candidatesTokenCount: 5 };
  it("JSON válido -> objeto, con uso y modelo", () => {
    const r = mapearRespuesta({ text: '{"a":1}', usageMetadata: usage, modelVersion: "m-x" }, "m");
    expect(r).toEqual({ raw: { a: 1 }, modelo: "m-x", tokensEntrada: 10, tokensSalida: 5 });
  });
  it("JSON inválido -> texto crudo; modelo cae al solicitado", () => {
    const r = mapearRespuesta({ text: "no json", usageMetadata: usage }, "m");
    expect(r.raw).toBe("no json");
    expect(r.modelo).toBe("m");
  });
});

describe("crearProveedorGemini", () => {
  const ok = { text: "{}", usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 2 } };
  function cliente(respuestas: unknown[]) {
    let n = 0;
    const llamadas: unknown[] = [];
    const client: GeminiClient = {
      models: {
        async generateContent(p) {
          llamadas.push(p);
          const x = respuestas[n++];
          if (x instanceof Error) throw x;
          return x as never;
        },
      },
    };
    return { client, llamadas, total: () => n };
  }
  const entrada = { system: "sys", user: "SECRETO capturado" };

  it("envía systemInstruction y contenido", async () => {
    const c = cliente([ok]);
    await crearProveedorGemini({ client: c.client }).clasificarCaptura(entrada);
    const p = c.llamadas[0] as { contents: string; config: { systemInstruction: string; responseMimeType: string } };
    expect(p.contents).toBe("SECRETO capturado");
    expect(p.config.systemInstruction).toBe("sys");
    expect(p.config.responseMimeType).toBe("application/json");
  });
  it("reintenta una vez ante 503 y luego funciona", async () => {
    const c = cliente([new ApiError({ message: "x", status: 503 }), ok]);
    await crearProveedorGemini({ client: c.client }).clasificarCaptura(entrada);
    expect(c.total()).toBe(2);
  });
  it("max_tokens lanza y llama a generateContent una sola vez", async () => {
    const c = cliente([{ text: "{", candidates: [{ finishReason: "MAX_TOKENS" }] }, ok]);
    await expect(crearProveedorGemini({ client: c.client }).clasificarCaptura(entrada)).rejects.toThrow("max_tokens");
    expect(c.total()).toBe(1);
  });
  it("no reintenta 400 y el error no incluye el texto", async () => {
    const c = cliente([new ApiError({ message: "SECRETO capturado", status: 400 })]);
    const p = crearProveedorGemini({ client: c.client }).clasificarCaptura(entrada);
    await expect(p).rejects.toThrow("gemini_error 400");
    await expect(p).rejects.not.toThrow(/SECRETO/);
    expect(c.total()).toBe(1);
  });
});
