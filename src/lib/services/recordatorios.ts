import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

export type Recurrencia = "Unico" | "Anual";

function esBisiesto(anio: number): boolean {
  return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
}

// Anual: misma fecha del año siguiente (29/2 pasa a 28/2 si ese año no es bisiesto). Unico: null.
export function siguienteFechaRecordatorio(r: {
  fecha_objetivo: string;
  recurrencia: Recurrencia;
}): string | null {
  if (r.recurrencia !== "Anual") return null;
  const [anio, mes, dia] = r.fecha_objetivo.split("-").map(Number);
  const siguiente = anio + 1;
  const diaFinal = mes === 2 && dia === 29 && !esBisiesto(siguiente) ? 28 : dia;
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${siguiente}-${dos(mes)}-${dos(diaFinal)}`;
}

export type ResultadoHecho = "completado" | "reprogramado";

// Unico pasa a Hecho con completado_at; Anual se mueve al año siguiente y sigue Pendiente.
export async function marcarRecordatorioHecho(
  db: SupabaseClient<Database>,
  id: string,
): Promise<ResultadoHecho> {
  const { data: r, error } = await db
    .from("recordatorios_persona")
    .select("id, fecha_objetivo, recurrencia")
    .eq("id", id)
    .eq("estado", "Pendiente")
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el recordatorio (${error.code ?? "sin código"})`);
  if (!r) throw new Error("Recordatorio no encontrado o ya completado");

  const siguiente = siguienteFechaRecordatorio({
    fecha_objetivo: r.fecha_objetivo,
    recurrencia: r.recurrencia as Recurrencia,
  });

  const cambio =
    siguiente === null
      ? { estado: "Hecho", completado_at: new Date().toISOString() }
      : { fecha_objetivo: siguiente };
  const { data, error: errorUpd } = await db
    .from("recordatorios_persona")
    .update(cambio)
    .eq("id", id)
    .eq("estado", "Pendiente")
    .select("id");
  if (errorUpd) throw new Error(`No se pudo actualizar el recordatorio (${errorUpd.code ?? "sin código"})`);
  if (!data || data.length === 0) throw new Error("Recordatorio no encontrado o ya completado");
  return siguiente === null ? "completado" : "reprogramado";
}
