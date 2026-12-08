import { ApiError } from "@google/genai";
import { describe, expect, it } from "vitest";
import {
  MAX_REINTENTOS,
  PRESUPUESTO_MAX_MS,
  TIMEOUT_MS,
  crearProveedorGemini,
  mapearRespuesta,
  sanearModelo,
  simplificarEsquema,
  type GeminiClient,
} from "./gemini";

describe("presupuesto de tiempo de Gemini", () => {
  it("timeout x (reintentos + 1) queda bajo el presupuesto (maxDuration de la ruta es 60 s)", () => {
    expect(TIMEOUT_MS * (MAX_REINTENTOS + 1)).toBeLessThan(PRESUPUESTO_MAX_MS);
    expect(PRESUPUESTO_MAX_MS).toBeLessThan(60_000);
  });
});

describe("sanearModelo", () => {
  it("quita espacios, comillas y el prefijo models/", () => {
    expect(sanearModelo("  gemini-3.5-flash-lite  ", "x")).toBe("gemini-3.5-flash-lite");
    expect(sanearModelo('"gemini-3.5-flash-lite"', "x")).toBe("gemini-3.5-flash-lite");
    expect(sanearModelo("models/gemini-3.5-flash-lite", "x")).toBe("gemini-3.5-flash-lite");
    expect(sanearModelo(undefined, "x")).toBe("x");
    expect(sanearModelo("   ", "x")).toBe("x");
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
  it("el error expone el código HTTP como propiedad status", async () => {
    const c = cliente([new ApiError({ message: "x", status: 429 }), new ApiError({ message: "x", status: 429 })]);
    const err = await crearProveedorGemini({ client: c.client })
      .clasificarCaptura(entrada)
      .catch((e: unknown) => e);
    expect((err as { status?: unknown }).status).toBe(429);
  });
  it("resolverConsulta devuelve solo raw, con esquema de consulta y sin reintentar max_tokens", async () => {
    const c = cliente([{ text: '{"intencion":"buscar_persona","persona_texto":"x"}' }]);
    const r = await crearProveedorGemini({ client: c.client }).resolverConsulta(entrada);
    expect(r).toEqual({ raw: { intencion: "buscar_persona", persona_texto: "x" } });
    const p = c.llamadas[0] as { config: { responseJsonSchema: { properties: Record<string, unknown> } } };
    expect(Object.keys(p.config.responseJsonSchema.properties)).toEqual(["intencion", "persona_texto"]);
    const c2 = cliente([{ text: "{", candidates: [{ finishReason: "MAX_TOKENS" }] }, ok]);
    await expect(crearProveedorGemini({ client: c2.client }).resolverConsulta(entrada)).rejects.toThrow("max_tokens");
    expect(c2.total()).toBe(1);
  });
  it("400 'too many states' reintenta una sola vez sin esquema y funciona", async () => {
    const c = cliente([new ApiError({ message: "schema produces a constraint that has too many states", status: 400 }), ok]);
    await crearProveedorGemini({ client: c.client }).clasificarCaptura(entrada);
    expect(c.total()).toBe(2);
    const [primera, segunda] = c.llamadas as { config: Record<string, unknown> }[];
    expect(primera.config.responseJsonSchema).toBeDefined();
    expect(segunda.config.responseJsonSchema).toBeUndefined();
    expect(segunda.config.responseMimeType).toBe("application/json");
  });
  it("si la llamada sin esquema también falla con 'too many states' no vuelve a intentarlo", async () => {
    const e = () => new ApiError({ message: "too many states", status: 400 });
    const c = cliente([e(), e(), ok]);
    await expect(crearProveedorGemini({ client: c.client }).resolverConsulta(entrada)).rejects.toThrow("gemini_error 400");
    expect(c.total()).toBe(2);
  });
  it("otro 400 no reintenta", async () => {
    const c = cliente([new ApiError({ message: "invalid argument", status: 400 }), ok]);
    await expect(crearProveedorGemini({ client: c.client }).clasificarCaptura(entrada)).rejects.toThrow("gemini_error 400");
    expect(c.total()).toBe(1);
  });
});

describe("simplificarEsquema", () => {
  it("quita las claves no soportadas a cualquier profundidad y conserva la estructura", () => {
    const r = simplificarEsquema({
      $schema: "x",
      type: "object",
      required: ["a"],
      properties: {
        a: { type: "string", pattern: "^x", format: "date", minLength: 1, maxLength: 5, enum: ["x", "y"] },
        format: { type: "string" },
        l: { type: "array", minItems: 1, maxItems: 20, items: { anyOf: [{ type: "integer", minimum: 0, maximum: 3, exclusiveMinimum: 0, exclusiveMaximum: 9 }, { type: "null" }] } },
      },
      $defs: { d: { type: "string", pattern: "p" } },
    });
    expect(r).toEqual({
      type: "object",
      required: ["a"],
      properties: {
        a: { type: "string", enum: ["x", "y"] },
        format: { type: "string" },
        l: { type: "array", items: { anyOf: [{ type: "integer" }, { type: "null" }] } },
      },
      $defs: { d: { type: "string" } },
    });
  });
});
