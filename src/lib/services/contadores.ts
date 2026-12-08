import "server-only";
import { crearClienteServidor } from "@/lib/db/server";

export type Contadores = {
  bandeja: number;
  preguntasCriticas: number;
  delegadosVencidos: number;
};

// Cliente de sesión: RLS limita las filas al usuario. Un error cuenta como 0
// para que el shell no se caiga por un contador.
export async function obtenerContadores(): Promise<Contadores> {
  const supabase = await crearClienteServidor();
  const [bandeja, preguntas, delegados] = await Promise.all([
    supabase
      .from("capturas")
      .select("id", { count: "exact", head: true })
      .eq("estado", "pendiente_aprobacion"),
    supabase
      .from("preguntas")
      .select("id", { count: "exact", head: true })
      .eq("estado", "Abierta")
      .eq("es_critica", true),
    supabase
      .from("delegados_con_semaforo")
      .select("id", { count: "exact", head: true })
      .eq("semaforo", "Vencido"),
  ]);
  return {
    bandeja: bandeja.count ?? 0,
    preguntasCriticas: preguntas.count ?? 0,
    delegadosVencidos: delegados.count ?? 0,
  };
}
