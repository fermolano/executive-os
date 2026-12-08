import { ApiError, GoogleGenAI, type GenerateContentParameters } from "@google/genai";
import { z } from "zod";
import type { LlmProvider } from "./proveedor";
import { PropuestaSchema } from "./esquemas";

export const MODELO_GEMINI_POR_DEFECTO = "gemini-4-hydrogen";
// Mismo presupuesto que anthropic.ts: timeout x (reintentos + 1) = 44 s < 50 s (maxDuration de la ruta = 60).
export const TIMEOUT_MS = 22_000;
export const MAX_REINTENTOS = 1;
export const PRESUPUESTO_MAX_MS = 50_000;
const MAX_TOKENS = 8000;

// Seam mínimo del SDK: permite inyectar un cliente falso en los tests.
export type GeminiClient = {
  models: {
    generateContent(p: GenerateContentParameters): Promise<{
      text?: string;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      modelVersion?: string;
      candidates?: { finishReason?: string }[];
    }>;
  };
};

type Respuesta = Awaited<ReturnType<GeminiClient["models"]["generateContent"]>>;

// responseJsonSchema no admite `$schema`; anyOf/oneOf sí (uniones discriminadas incluidas).
function esquemaRespuesta(): unknown {
  const { $schema: _omitido, ...resto } = z.toJSONSchema(PropuestaSchema) as Record<string, unknown>;
  return resto;
}

// Reintenta 429, 5xx y fallos de transporte/timeout (cualquier error que no sea ApiError).
export function esReintentable(e: unknown): boolean {
  if (e instanceof ApiError) return e.status === 429 || e.status >= 500;
  return true;
}

// JSON -> objeto; si no parsea, el texto crudo (validarPropuesta lo rechaza como no JSON).
export function mapearRespuesta(r: Respuesta, modeloSolicitado: string) {
  const texto = r.text ?? "";
  let raw: unknown = texto;
  try {
    raw = JSON.parse(texto);
  } catch {
    // raw queda como texto.
  }
  return {
    raw,
    modelo: r.modelVersion || modeloSolicitado,
    tokensEntrada: r.usageMetadata?.promptTokenCount ?? 0,
    tokensSalida: r.usageMetadata?.candidatesTokenCount ?? 0,
  };
}

// GEMINI_API_KEY y GEMINI_MODEL se leen aquí, no al importar: el build pasa sin ellas.
export function crearProveedorGemini(deps: { client?: GeminiClient } = {}): LlmProvider {
  const client: GeminiClient =
    deps.client ??
    (new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { timeout: TIMEOUT_MS, retryOptions: { attempts: 1 } },
    }) as unknown as GeminiClient);
  const modelo = process.env.GEMINI_MODEL || MODELO_GEMINI_POR_DEFECTO;
  return {
    async clasificarCaptura({ system, user }) {
      const params: GenerateContentParameters = {
        model: modelo,
        contents: user,
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: esquemaRespuesta(),
          maxOutputTokens: MAX_TOKENS,
          temperature: 0.2,
        },
      };
      let respuesta: Respuesta;
      for (let intento = 0; ; intento++) {
        try {
          respuesta = await client.models.generateContent(params);
          break;
        } catch (e) {
          if (intento >= MAX_REINTENTOS || !esReintentable(e)) {
            // Sin el mensaje original: podría reflejar el texto de la captura.
            const estado = e instanceof ApiError ? ` ${e.status}` : "";
            throw new Error(`gemini_error${estado}`);
          }
        }
      }
      // Fuera del bucle: max_tokens es determinista, no se reintenta.
      if (respuesta.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new Error("max_tokens");
      return mapearRespuesta(respuesta, modelo);
    },
  };
}
