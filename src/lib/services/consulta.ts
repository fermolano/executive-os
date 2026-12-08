import type { LlmProvider } from "@/lib/ai/proveedor";
import { ConsultaSchema } from "@/lib/ai/esquemas";
import { construirPromptConsulta } from "@/lib/ai/prompts";
import type { PersonaResumen } from "./personas";

export type Coincidencia = PersonaResumen & { relevancia: number };

export type ResultadoConsulta =
  | { tipo: "ficha"; personaId: string }
  | { tipo: "candidatos"; candidatos: PersonaResumen[] }
  | { tipo: "no_soportada"; mensaje: string };

export const MENSAJE_NO_SOPORTADA = "Por ahora puedo responder sobre personas: prueba «¿qué tengo con José?»";
export const UMBRAL_UNICO = 0.5;
export const BRECHA_AMBIGUA = 0.1;
const MAX_CANDIDATOS = 5;

type Intencion = { intencion: "persona_operativa" | "buscar_persona" | "no_soportada"; persona_texto: string };

// Cualquier fallo del proveedor o salida inválida degrada a buscar con el texto completo:
// la búsqueda siempre funciona, sin LLM.
async function interpretar(texto: string, llm: Pick<LlmProvider, "resolverConsulta">): Promise<Intencion> {
  const respaldo: Intencion = { intencion: "buscar_persona", persona_texto: texto };
  try {
    const { raw } = await llm.resolverConsulta(construirPromptConsulta(texto));
    const dato = typeof raw === "string" ? JSON.parse(raw) : raw;
    const r = ConsultaSchema.safeParse(dato);
    if (!r.success) return respaldo;
    return { intencion: r.data.intencion, persona_texto: r.data.persona_texto.trim() || texto };
  } catch {
    return respaldo;
  }
}

// La respuesta se arma solo con datos: el LLM únicamente extrae { intencion, persona_texto }.
export async function resolverConsulta(
  texto: string,
  deps: { llm: Pick<LlmProvider, "resolverConsulta">; buscar: (texto: string) => Promise<Coincidencia[]> },
): Promise<ResultadoConsulta> {
  const limpio = texto.trim();
  const { intencion, persona_texto } = await interpretar(limpio, deps.llm);
  if (intencion === "no_soportada") return { tipo: "no_soportada", mensaje: MENSAJE_NO_SOPORTADA };

  const filas = [...(await deps.buscar(persona_texto))].sort((a, b) => b.relevancia - a.relevancia);
  const [primero, segundo] = filas;
  if (
    primero &&
    primero.relevancia >= UMBRAL_UNICO &&
    (!segundo || primero.relevancia - segundo.relevancia >= BRECHA_AMBIGUA)
  ) {
    return { tipo: "ficha", personaId: primero.id };
  }
  const candidatos = filas.slice(0, MAX_CANDIDATOS).map((f) => ({
    id: f.id,
    nombre: f.nombre,
    apodos_descriptores: f.apodos_descriptores,
    cargo: f.cargo,
    area: f.area,
    jefe_id: f.jefe_id,
  }));
  return { tipo: "candidatos", candidatos };
}
