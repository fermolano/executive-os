import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { LlmProvider } from "./proveedor";
import { ConsultaSchema, PropuestaSchema } from "./esquemas";

export const MODELO_POR_DEFECTO = "claude-sonnet-5-5";
// Presupuesto total < 50 s (la ruta tiene maxDuration 60): timeout x (reintentos + 1) = 44 s.
export const TIMEOUT_MS = 22_000;
export const MAX_REINTENTOS = 1;
export const PRESUPUESTO_MAX_MS = 50_000;
const MAX_TOKENS = 8000;
const MAX_TOKENS_CONSULTA = 300; // salida diminuta: { intencion, persona_texto }. // 20 acciones caben de sobra; acota también el pensamiento adaptativo.

// ANTHROPIC_API_KEY y ANTHROPIC_MODEL se leen aquí, no al importar: el build pasa sin ellas.
export function crearProveedorAnthropic(): LlmProvider {
  const client = new Anthropic({ timeout: TIMEOUT_MS, maxRetries: MAX_REINTENTOS });
  const modelo = process.env.ANTHROPIC_MODEL || MODELO_POR_DEFECTO;
  return {
    async clasificarCaptura({ system, user }) {
      // Sonnet 5.5 rechaza temperature/top_p/top_k con valores no predeterminados (400):
      // el determinismo viene del esquema estructurado y de effort bajo, no de temperature.
      const r = await client.messages.create({
        model: modelo,
        max_tokens: MAX_TOKENS,
        system,
        messages: [{ role: "user", content: user }],
        output_config: { effort: "low", format: zodOutputFormat(PropuestaSchema) },
      });
      if (r.stop_reason === "refusal") throw new Error("rechazo");
      if (r.stop_reason === "max_tokens") throw new Error("max_tokens");
      const texto = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      let raw: unknown = texto;
      try {
        raw = JSON.parse(texto);
      } catch {
        // raw queda como texto: validarPropuesta lo rechaza como no JSON.
      }
      return { raw, modelo: r.model, tokensEntrada: r.usage.input_tokens, tokensSalida: r.usage.output_tokens };
    },
    async resolverConsulta({ system, user }) {
      const r = await client.messages.create({
        model: modelo,
        max_tokens: MAX_TOKENS_CONSULTA,
        system,
        messages: [{ role: "user", content: user }],
        output_config: { effort: "low", format: zodOutputFormat(ConsultaSchema) },
      });
      if (r.stop_reason === "refusal") throw new Error("rechazo");
      if (r.stop_reason === "max_tokens") throw new Error("max_tokens");
      const texto = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      let raw: unknown = texto;
      try {
        raw = JSON.parse(texto);
      } catch {
        // raw queda como texto: el consumidor lo rechaza como no JSON.
      }
      return { raw };
    },
  };
}
