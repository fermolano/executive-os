import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

type Db = SupabaseClient<Database>;

export type Semaforo = "A tiempo" | "Próximo" | "Vencido";

type FilaVista = Database["public"]["Views"]["delegados_con_semaforo"]["Row"];
export type DelegadoConSemaforo = {
  [K in keyof FilaVista]: NonNullable<FilaVista[K]>;
} & { fecha_checkin: string | null; semaforo: Semaforo | "Completado" | "Cancelado" };

export type FiltroDelegados = {
  personaId?: string;
  soloReportesDirectos?: boolean;
  semaforo?: Semaforo;
  yoId: string;
  jefes: Record<string, string | null>;
};

export function filtrarDelegados(items: DelegadoConSemaforo[], f: FiltroDelegados): DelegadoConSemaforo[] {
  return items.filter((d) => {
    if (f.personaId && d.persona_id !== f.personaId) return false;
    if (f.semaforo && d.semaforo !== f.semaforo) return false;
    if (f.soloReportesDirectos && f.jefes[d.persona_id] !== f.yoId) return false;
    return true;
  });
}

export async function listarDelegadosAbiertos(db: Db): Promise<DelegadoConSemaforo[]> {
  const { data, error } = await db
    .from("delegados_con_semaforo")
    .select("*")
    .eq("estado", "Abierto")
    .order("fecha_limite", { ascending: true });
  if (error) throw new Error(`No se pudieron leer los delegados (${error.code ?? "sin código"})`);
  return (data ?? []) as DelegadoConSemaforo[];
}

export async function cerrarDelegado(db: Db, id: string, estado: "Completado" | "Cancelado"): Promise<boolean> {
  const { data, error } = await db
    .from("delegados")
    .update({ estado, completado_at: estado === "Completado" ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("estado", "Abierto")
    .select("id");
  if (error) throw new Error(`No se pudo cerrar el delegado (${error.code ?? "sin código"})`);
  return (data?.length ?? 0) > 0;
}

export async function guardarNotasSeguimiento(db: Db, id: string, notas: string): Promise<boolean> {
  const { data, error } = await db.from("delegados").update({ notas_seguimiento: notas }).eq("id", id).select("id");
  if (error) throw new Error(`No se pudieron guardar las notas (${error.code ?? "sin código"})`);
  return (data?.length ?? 0) > 0;
}
