import "server-only";
import type { Briefing } from "@/lib/briefing/tipos";
import { crearClienteAdmin } from "@/lib/db/admin";
import { crearProveedorAnthropic } from "@/lib/ai/anthropic";
import { crearCaptura } from "@/lib/services/capturas";
import { marcarCapturaConError, procesarCaptura } from "@/lib/services/procesar-captura";

// Siempre con el userId resuelto del token; nunca de la solicitud.
export async function crearCapturaComoAgente(userId: string, texto: string): Promise<{ id: string }> {
  return crearCaptura(crearClienteAdmin(), { userId, canal: "Instinct", texto });
}

export async function obtenerBriefingComoAgente(
  userId: string,
): Promise<{ briefing: Briefing; incluirDetallePersonal: boolean }> {
  const db = crearClienteAdmin();
  const [rpc, ajustes] = await Promise.all([
    db.rpc("obtener_briefing", { p_user_id: userId }),
    db
      .from("ajustes_usuario")
      .select("briefing_incluye_detalle_personal")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (rpc.error || !rpc.data) throw new Error(`obtener_briefing: ${rpc.error?.code ?? "vacío"}`);
  if (ajustes.error) throw new Error(`ajustes_usuario: ${ajustes.error.code}`);
  return {
    briefing: rpc.data as unknown as Briefing,
    // Minimización: por defecto sin detalle personal.
    incluirDetallePersonal: ajustes.data?.briefing_incluye_detalle_personal ?? false,
  };
}

// Clasifica con el cliente admin, siempre acotado al userId del token. Nunca lanza ni registra el
// texto: si algo falla, la captura queda en 'error' con un detalle genérico (texto intacto).
export async function procesarCapturaComoAgente(capturaId: string, userId: string): Promise<void> {
  let db: ReturnType<typeof crearClienteAdmin> | null = null;
  try {
    db = crearClienteAdmin();
    await procesarCaptura(capturaId, { db, llm: crearProveedorAnthropic(), userId });
  } catch {
    try {
      if (db) await marcarCapturaConError(db, capturaId, userId);
    } catch {
      /* sin más recurso; sin log: podría arrastrar datos de la captura */
    }
  }
}
