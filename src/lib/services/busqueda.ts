import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import { buscarPersonasConRelevancia } from "./personas";

type Db = SupabaseClient<Database>;

export type ResultadosBusqueda = {
  personas: { id: string; nombre: string; detalle: string }[];
  preguntas: { id: string; texto: string }[];
  delegados: { id: string; texto: string; responsable: string | null }[];
};

// % _ y \ son comodines de ilike: se escapan para que el texto del usuario sea literal.
export function escaparLike(t: string): string {
  return t.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function buscarTodo(db: Db, texto: string): Promise<ResultadosBusqueda> {
  const t = texto.trim();
  if (!t) return { personas: [], preguntas: [], delegados: [] };
  const patron = `%${escaparLike(t)}%`;
  const [personas, preguntas, delegados] = await Promise.all([
    buscarPersonasConRelevancia(db, t, 6),
    db.from("preguntas").select("id, pregunta, tema").ilike("pregunta", patron).neq("estado", "Archivada").limit(5),
    db
      .from("delegados_con_semaforo")
      .select("id, tarea, persona_id")
      .ilike("tarea", patron)
      .eq("estado", "Abierto")
      .limit(5),
  ]);
  if (preguntas.error || delegados.error) throw new Error("No se pudo buscar");
  const ids = [...new Set((delegados.data ?? []).flatMap((d) => (d.persona_id ? [d.persona_id] : [])))];
  const nombres = new Map<string, string>();
  if (ids.length) {
    const { data } = await db.from("personas").select("id, nombre").in("id", ids);
    for (const p of data ?? []) nombres.set(p.id, p.nombre);
  }
  return {
    personas: personas.map((p) => ({ id: p.id, nombre: p.nombre, detalle: [p.cargo, p.area].filter(Boolean).join(" · ") })),
    preguntas: (preguntas.data ?? []).map((q) => ({ id: q.id, texto: q.pregunta || q.tema })),
    delegados: (delegados.data ?? []).flatMap((d) =>
      d.id && d.tarea ? [{ id: d.id, texto: d.tarea, responsable: d.persona_id ? (nombres.get(d.persona_id) ?? null) : null }] : [],
    ),
  };
}
