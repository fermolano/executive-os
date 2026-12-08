import { ApiError, GoogleGenAI, type GenerateContentParameters } from "@google/genai";
import { z } from "zod";
import type { LlmProvider } from "./proveedor";
import { ConsultaSchema, PropuestaSchema } from "./esquemas";

export const MODELO_GEMINI_POR_DEFECTO = "gemini-4-hydrogen";

// El valor puede venir pegado con espacios, comillas o el prefijo models/; la API lo rechaza como formato inválido.
export function sanearModelo(valor: string | undefined, porDefecto: string): string {
  const limpio = (valor ?? "").trim().replace(/^["']+|["']+$/g, "").replace(/^models\//, "").trim();
  return limpio || porDefecto;
}
// Mismo presupuesto que anthropic.ts: timeout x (reintentos + 1) = 44 s < 50 s (maxDuration de la ruta = 60).
export const TIMEOUT_MS = 22_000;
export const MAX_REINTENTOS = 1;
export const PRESUPUESTO_MAX_MS = 50_000;
const MAX_TOKENS = 8000;
const MAX_TOKENS_CONSULTA = 300;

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

// Palabras clave que Gemini cuenta como "estados" al servir el esquema y que lo vuelven demasiado complejo.
// zod (validarPropuesta, ConsultaSchema) sigue aplicándolas después, así que no se pierde ninguna validación.
const CLAVES_NO_SOPORTADAS = new Set([
  "$schema",
  "pattern",
  "format",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
]);

// Quita recursivamente (objetos, arrays, anyOf, $defs, properties...) las claves no soportadas.
// Solo en posición de keyword: el valor de `properties`/`$defs` es un mapa de nombres, donde una
// propiedad llamada "format" o "pattern" no debe borrarse.
export function simplificarEsquema(nodo: unknown): unknown {
  if (Array.isArray(nodo)) return nodo.map(simplificarEsquema);
  if (nodo === null || typeof nodo !== "object") return nodo;
  const salida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(nodo as Record<string, unknown>)) {
    if (CLAVES_NO_SOPORTADAS.has(k)) continue;
    if ((k === "properties" || k === "$defs" || k === "definitions") && v && typeof v === "object" && !Array.isArray(v)) {
      salida[k] = Object.fromEntries(Object.entries(v).map(([n, sub]) => [n, simplificarEsquema(sub)]));
    } else {
      salida[k] = simplificarEsquema(v);
    }
  }
  return salida;
}

function esquemaRespuesta(esquema: z.ZodType = PropuestaSchema): unknown {
  return simplificarEsquema(z.toJSONSchema(esquema));
}

export function esDemasiadosEstados(e: unknown): boolean {
  return e instanceof ApiError && e.status === 400 && /too many states/i.test(e.message);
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
  const modelo = sanearModelo(process.env.GEMINI_MODEL, MODELO_GEMINI_POR_DEFECTO);
  async function llamar(params: GenerateContentParameters): Promise<Respuesta> {
    const inicio = Date.now();
    let sinEsquema = false;
    for (let intento = 0; ; intento++) {
      try {
        return await client.models.generateContent(params);
      } catch (e) {
        // Esquema demasiado complejo para servirlo: una sola vez, sin esquema (zod valida después).
        // Es otra configuración, no un reintento de transporte, pero respeta el presupuesto total.
        if (!sinEsquema && esDemasiadosEstados(e) && Date.now() - inicio + TIMEOUT_MS < PRESUPUESTO_MAX_MS) {
          sinEsquema = true;
          const config = { ...params.config };
          delete config.responseJsonSchema;
          params = { ...params, config };
          intento--;
          continue;
        }
        if (intento >= MAX_REINTENTOS || !esReintentable(e)) {
          // Sin el mensaje original en el error: podría reflejar el texto de la captura.
          // El código HTTP viaja como propiedad para que el llamador lo registre sin exponer el mensaje.
          // El mensaje crudo del proveedor va solo al log del servidor, truncado, para poder diagnosticar.
          if (e instanceof ApiError) console.error(`gemini_error HTTP ${e.status}: ${e.message.slice(0, 300)}`);
          else console.error("gemini_error sin respuesta HTTP");
          const err = new Error(e instanceof ApiError ? `gemini_error ${e.status}` : "gemini_error") as Error & { status?: number };
          if (e instanceof ApiError) err.status = e.status;
          throw err;
        }
      }
    }
  }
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
      const respuesta = await llamar(params);
      // Fuera del bucle: max_tokens es determinista, no se reintenta.
      if (respuesta.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new Error("max_tokens");
      return mapearRespuesta(respuesta, modelo);
    },
    async resolverConsulta({ system, user }) {
      const respuesta = await llamar({
        model: modelo,
        contents: user,
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: esquemaRespuesta(ConsultaSchema),
          maxOutputTokens: MAX_TOKENS_CONSULTA,
          temperature: 0,
        },
      });
      if (respuesta.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new Error("max_tokens");
      return { raw: mapearRespuesta(respuesta, modelo).raw };
    },
  };
}
