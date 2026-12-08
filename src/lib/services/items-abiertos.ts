import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import type { ItemAbierto } from "@/lib/ai/esquemas";

type Db = SupabaseClient<Database>;

const LIMITE_POR_TABLA = 100;
const ERR = (que: string, code?: string) => new Error(`No se pudieron leer ${que} (${code ?? "sin código"})`);

type Opciones = { userId?: string };

// Con el cliente admin hay que pasar userId (RLS no aplica); con el de sesión RLS ya acota.
function acotar<T extends { eq: (c: string, v: string) => T }>(q: T, o?: Opciones): T {
  return o?.userId ? q.eq("user_id", o.userId) : q;
}

// updated_at de cada persona: base del chequeo de conflictos de actualizar_persona.
export async function versionesPersonas(db: Db, o?: Opciones): Promise<Map<string, string>> {
  const { data, error } = await acotar(db.from("personas").select("id, updated_at"), o);
  if (error) throw ERR("las personas", error.code);
  return new Map((data ?? []).map((p) => [p.id, p.updated_at]));
}

// Pendientes, delegados, preguntas y recordatorios abiertos, para que el clasificador
// proponga cierres y actualizaciones. `persona` es el nombre, no el id.
export async function listarItemsAbiertos(db: Db, o?: Opciones): Promise<ItemAbierto[]> {
  const [pen, del, pre, rec, per] = await Promise.all([
    acotar(
      db.from("pendientes").select("id, titulo, fecha_limite, persona_id, updated_at").in("estado", ["Pendiente", "En progreso"]),
      o,
    )
      .order("updated_at", { ascending: false })
      .limit(LIMITE_POR_TABLA),
    acotar(db.from("delegados").select("id, tarea, fecha_limite, persona_id, updated_at").eq("estado", "Abierto"), o)
      .order("updated_at", { ascending: false })
      .limit(LIMITE_POR_TABLA),
    acotar(db.from("preguntas").select("id, tema, pregunta, persona_id, updated_at").eq("estado", "Abierta"), o)
      .order("updated_at", { ascending: false })
      .limit(LIMITE_POR_TABLA),
    acotar(
      db.from("recordatorios_persona").select("id, motivo, fecha_objetivo, persona_id, updated_at").eq("estado", "Pendiente"),
      o,
    )
      .order("updated_at", { ascending: false })
      .limit(LIMITE_POR_TABLA),
    acotar(db.from("personas").select("id, nombre"), o),
  ]);
  for (const [r, que] of [
    [pen, "los pendientes"],
    [del, "los delegados"],
    [pre, "las preguntas"],
    [rec, "los recordatorios"],
    [per, "las personas"],
  ] as const) {
    if (r.error) throw ERR(que, r.error.code);
  }
  const nombres = new Map((per.data ?? []).map((p) => [p.id, p.nombre]));
  const nombre = (id: string | null) => (id ? (nombres.get(id) ?? null) : null);

  return [
    ...(pen.data ?? []).map((r) => ({
      id: r.id,
      tabla: "pendientes" as const,
      titulo: r.titulo,
      persona: nombre(r.persona_id),
      fecha: r.fecha_limite,
      updated_at: r.updated_at,
    })),
    ...(del.data ?? []).map((r) => ({
      id: r.id,
      tabla: "delegados" as const,
      titulo: r.tarea,
      persona: nombre(r.persona_id),
      fecha: r.fecha_limite,
      updated_at: r.updated_at,
    })),
    ...(pre.data ?? []).map((r) => ({
      id: r.id,
      tabla: "preguntas" as const,
      titulo: r.pregunta ? `${r.tema}: ${r.pregunta}` : r.tema,
      persona: nombre(r.persona_id),
      fecha: null,
      updated_at: r.updated_at,
    })),
    ...(rec.data ?? []).map((r) => ({
      id: r.id,
      tabla: "recordatorios_persona" as const,
      titulo: r.motivo,
      persona: nombre(r.persona_id),
      fecha: r.fecha_objetivo,
      updated_at: r.updated_at,
    })),
  ];
}
