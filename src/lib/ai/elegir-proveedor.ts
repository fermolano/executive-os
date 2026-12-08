import { crearProveedorAnthropic } from "./anthropic";
import { crearProveedorGemini } from "./gemini";
import type { LlmProvider } from "./proveedor";

export type NombreProveedor = "gemini" | "anthropic";

// LLM_PROVIDER manda si es válido; si no, gemini cuando hay GEMINI_API_KEY; si no, anthropic.
export function elegirNombreProveedor(env: Record<string, string | undefined>): NombreProveedor {
  const forzado = env.LLM_PROVIDER?.trim().toLowerCase();
  if (forzado === "gemini" || forzado === "anthropic") return forzado;
  return env.GEMINI_API_KEY ? "gemini" : "anthropic";
}

export function crearProveedorLlm(): LlmProvider {
  const nombre = elegirNombreProveedor(process.env);
  // Solo al log del servidor, sin valores: permite verificar en producción qué proveedor y modelo quedaron activos.
  console.log(
    `proveedor_llm: ${nombre} (LLM_PROVIDER=${process.env.LLM_PROVIDER ?? "sin definir"}, GEMINI_API_KEY=${process.env.GEMINI_API_KEY ? "presente" : "ausente"}, ANTHROPIC_API_KEY=${process.env.ANTHROPIC_API_KEY ? "presente" : "ausente"}, modelo=${nombre === "gemini" ? process.env.GEMINI_MODEL ?? "por defecto" : process.env.ANTHROPIC_MODEL ?? "por defecto"})`,
  );
  return nombre === "gemini" ? crearProveedorGemini() : crearProveedorAnthropic();
}
