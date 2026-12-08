import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

type Db = SupabaseClient<Database>;

export type Pendiente = Database["public"]["Tables"]["pendientes"]["Row"];

export class ErrorDelegar extends Error {}

function rango(p: Pendiente, hoy: string): number {
  if (p.fecha_limite && p.fecha_limite < hoy) return 0;
  if (p.fecha_limite === hoy) return 1;
  if (p.prioridad === "Alta") return 2;
  return 3;
}

// Vencidos, luego hoy, luego prioridad Alta, luego fecha ascendente (sin fecha al final).
export function ordenarPendientes(items: Pendiente[], hoy: string): Pendiente[] {
  return [...items].sort((a, b) => {
    const dr = rango(a, hoy) - rango(b, hoy);
    if (dr !== 0) return dr;
    if (a.fecha_limite && b.fecha_limite) return a.fecha_limite.localeCompare(b.fecha_limite);
    if (a.fecha_limite) return -1;
    if (b.fecha_limite) return 1;
    return 0;
  });
}

export function esFocoCritico(p: Pendiente, hoy: string): boolean {
  return p.prioridad === "Alta" || (!!p.fecha_limite && p.fecha_limite <= hoy);
}

export async function listarPendientesAbiertos(db: Db): Promise<Pendiente[]> {
  const { data, error } = await db.from("pendientes").select("*").in("estado", ["Pendiente", "En progreso"]);
  if (error) throw new Error(`No se pudieron leer los pendientes (${error.code ?? "sin código"})`);
  return data ?? [];
}

export async function completarPendiente(db: Db, id: string): Promise<boolean> {
  const { data, error } = await db
    .from("pendientes")
    .update({ estado: "Completado", completado_at: new Date().toISOString() })
    .eq("id", id)
    .in("estado", ["Pendiente", "En progreso"])
    .select("id");
  if (error) throw new Error(`No se pudo completar el pendiente (${error.code ?? "sin código"})`);
  return (data?.length ?? 0) > 0;
}

// Transaccional en SQL: crea el delegado y marca el pendiente como Delegado.
export async function delegarPendiente(
  db: Db,
  { pendienteId, personaId, fechaLimite, fechaCheckin }: { pendienteId: string; personaId: string; fechaLimite: string; fechaCheckin: string | null },
): Promise<string> {
  const { data, error } = await db.rpc("delegar_pendiente", {
    p_pendiente_id: pendienteId,
    p_persona_id: personaId,
    p_fecha_limite: fechaLimite,
    p_fecha_checkin: fechaCheckin ?? undefined,
  });
  if (error) {
    if (error.code === "P0002") throw new ErrorDelegar("Ese pendiente ya no existe.");
    if (error.code === "23514") throw new ErrorDelegar("El check-in no puede ser posterior a la fecha límite.");
    if (error.code === "22023") {
      throw new ErrorDelegar(
        /Responsable/i.test(error.message ?? "")
          ? "Elige un responsable activo de tu equipo."
          : "Ese pendiente ya fue delegado o completado.",
      );
    }
    throw new Error(`No se pudo delegar (${error.code ?? "sin código"})`);
  }
  return data as string;
}
