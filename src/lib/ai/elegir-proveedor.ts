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
  return elegirNombreProveedor(process.env) === "gemini" ? crearProveedorGemini() : crearProveedorAnthropic();
}
