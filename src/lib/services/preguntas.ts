import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

type Db = SupabaseClient<Database>;

export type Pregunta = Database["public"]["Tables"]["preguntas"]["Row"];

export type NuevaPregunta = {
  userId: string;
  tema: string;
  pregunta: string;
  area: string;
  personaId: string | null;
  esCritica: boolean;
};

export async function listarPreguntas(db: Db): Promise<Pregunta[]> {
  const { data, error } = await db
    .from("preguntas")
    .select("*")
    .neq("estado", "Archivada")
    .order("es_critica", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron leer las preguntas (${error.code ?? "sin código"})`);
  return data ?? [];
}

export async function crearPregunta(db: Db, n: NuevaPregunta): Promise<string> {
  const { data, error } = await db
    .from("preguntas")
    .insert({
      user_id: n.userId,
      tema: n.tema,
      pregunta: n.pregunta,
      area: n.area || "General",
      persona_id: n.personaId,
      es_critica: n.esCritica,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`No se pudo crear la pregunta (${error?.code ?? "sin código"})`);
  return data.id;
}

export async function responderPregunta(db: Db, id: string, respuesta: string): Promise<boolean> {
  const { data, error } = await db
    .from("preguntas")
    .update({ estado: "Respondida", respuesta, respondida_at: new Date().toISOString() })
    .eq("id", id)
    .eq("estado", "Abierta")
    .select("id");
  if (error) throw new Error(`No se pudo guardar la respuesta (${error.code ?? "sin código"})`);
  return (data?.length ?? 0) > 0;
}
