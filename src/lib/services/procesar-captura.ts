import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/db/types";
import type { LlmProvider } from "@/lib/ai/proveedor";
import { validarPropuesta, type ItemAbierto, type Propuesta } from "@/lib/ai/esquemas";
import { construirContextoFecha, construirPromptClasificacion } from "@/lib/ai/prompts";
import { listarItemsAbiertos, versionesPersonas } from "./items-abiertos";
import { listarPersonas } from "./personas";

type Db = SupabaseClient<Database>;

export type ResultadoClasificacion =
  | { ok: true; propuesta: Propuesta; modelo: string; tokensEntrada: number; tokensSalida: number }
  | {
      ok: false;
      categoria: "llm_error" | "json_invalido" | "validacion" | "interno";
      mensaje: string;
      modelo?: string;
      tokensEntrada?: number;
      tokensSalida?: number;
    };

export type CambiosCaptura = Database["public"]["Tables"]["capturas"]["Update"];

// Transición pura. Nunca incluye texto de la captura ni salida cruda del LLM.
export function siguienteEstado(r: ResultadoClasificacion): CambiosCaptura {
  const comun = {
    modelo: r.modelo ?? null,
    tokens_entrada: r.tokensEntrada ?? null,
    tokens_salida: r.tokensSalida ?? null,
  };
  if (r.ok) {
    return {
      ...comun,
      estado: "pendiente_aprobacion",
      propuesta_json: r.propuesta as unknown as Json,
      error_detalle: null,
    };
  }
  return { ...comun, estado: "error", error_detalle: `${r.categoria}: ${r.mensaje}` };
}

const ESTADOS_PROCESABLES = ["procesando", "error"];

async function guardar(db: Db, id: string, userId: string, cambios: CambiosCaptura) {
  const { error } = await db.from("capturas").update(cambios).eq("id", id).eq("user_id", userId);
  if (error) throw new Error(`No se pudo guardar la captura (${error.code})`);
}

// Marca error con detalle genérico. Para fallos fuera de la clasificación (la propia
// persistencia, el cliente admin); el texto original queda intacto para "Reintentar".
export async function marcarCapturaConError(db: Db, id: string, userId: string): Promise<void> {
  await db
    .from("capturas")
    .update({ estado: "error", error_detalle: "interno: no se pudo procesar la captura" })
    .eq("id", id)
    .eq("user_id", userId)
    .in("estado", ESTADOS_PROCESABLES);
}

export async function procesarCaptura(
  capturaId: string,
  deps: {
    db: Db;
    llm: Pick<LlmProvider, "clasificarCaptura">;
    ahora?: Date;
    // Obligatorio con el cliente admin (RLS no aplica); con el de sesión, RLS ya acota.
    userId?: string;
    itemsAbiertos?: ItemAbierto[];
  },
): Promise<void> {
  const { db, llm } = deps;
  let consulta = db.from("capturas").select("id, user_id, estado, texto_original").eq("id", capturaId);
  if (deps.userId) consulta = consulta.eq("user_id", deps.userId);
  const { data: captura, error } = await consulta.maybeSingle();
  if (error) throw new Error(`No se pudo leer la captura (${error.code})`);
  if (!captura || !ESTADOS_PROCESABLES.includes(captura.estado)) return;

  const userId = captura.user_id;
  const { data: ajustes } = await db
    .from("ajustes_usuario")
    .select("zona_horaria")
    .eq("user_id", userId)
    .maybeSingle();
  const zona = ajustes?.zona_horaria ?? "America/Bogota";
  const personas = await listarPersonas(db, { userId });
  // Ítems abiertos y versiones de personas: contexto del prompt y base de los refs validados.
  const [itemsAbiertos, versiones] = await Promise.all([
    deps.itemsAbiertos ? Promise.resolve(deps.itemsAbiertos) : listarItemsAbiertos(db, { userId }),
    versionesPersonas(db, { userId }),
  ]);
  const prompt = construirPromptClasificacion({
    fecha: construirContextoFecha(zona, deps.ahora ?? new Date()),
    personas,
    itemsAbiertos,
    texto: captura.texto_original,
  });

  let resultado: ResultadoClasificacion;
  try {
    const out = await llm.clasificarCaptura(prompt);
    const v = validarPropuesta(out.raw, {
      personaIds: new Set(personas.map((p) => p.id)),
      items: itemsAbiertos,
      versionesPersonas: versiones,
    });
    const metricas = { modelo: out.modelo, tokensEntrada: out.tokensEntrada, tokensSalida: out.tokensSalida };
    if (v.ok) resultado = { ok: true, propuesta: v.propuesta, ...metricas };
    else {
      const categoria = typeof out.raw === "string" ? "json_invalido" : "validacion";
      resultado = { ok: false, categoria, mensaje: v.error, ...metricas };
    }
  } catch (e) {
    // El mensaje crudo va solo al log del servidor; en la captura queda el detalle fijo de abajo.
    console.error(`llm_error status=${String((e as { status?: unknown })?.status ?? "sin código")}: ${e instanceof Error ? e.message.slice(0, 300) : "error sin mensaje"}`);
    // Mensaje fijo: el del SDK o del proveedor podría citar la entrada.
    const estado = (e as { status?: unknown })?.status;
    resultado = {
      ok: false,
      categoria: "llm_error",
      mensaje: typeof estado === "number" ? `el proveedor respondió HTTP ${estado}` : "falló la llamada al proveedor",
    };
  }
  await guardar(db, capturaId, userId, siguienteEstado(resultado));
}
