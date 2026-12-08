"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { validarAccionesAprobacion } from "@/lib/ai/esquemas";
import { procesarCapturaComoAgente } from "@/lib/agents/servicios";
import { verificarAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import type { Json } from "@/lib/db/types";
import { filtroDescartable, filtroReintentable, limiteAtascada } from "@/lib/services/bandeja";
import { crearCaptura, MAX_CAPTURA } from "@/lib/services/capturas";

export type Resultado = { ok: true } | { ok: false; error: string };
export type ResultadoAprobar = { ok: true; aplicadas: number; conflictos: number } | { ok: false; error: string };

const NO_AUTORIZADO = "Tu sesión no está verificada. Vuelve a iniciar sesión.";
const GENERICO = "No se pudo completar la acción. Inténtalo de nuevo.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refrescar() {
  revalidatePath("/bandeja");
  revalidatePath("/hoy");
  revalidatePath("/pendientes");
  revalidatePath("/delegados");
  revalidatePath("/preguntas");
  revalidatePath("/personas", "layout");
  revalidatePath("/", "layout"); // contadores
}

// Clasifica después de responder, con el cliente admin acotado al userId de la sesión ya
// verificada (aal2): un JWT de sesión que expire no puede dejar la captura atascada.
// Nunca lanza ni registra el texto: ante cualquier fallo la captura queda en 'error'.
function programarProcesamiento(capturaId: string, userId: string) {
  after(() => procesarCapturaComoAgente(capturaId, userId));
}

export async function crearCapturaAccion(texto: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const limpio = typeof texto === "string" ? texto.trim() : "";
  if (limpio.length < 1) return { ok: false, error: "Escribe algo para anotar." };
  if (limpio.length > MAX_CAPTURA) return { ok: false, error: `Máximo ${MAX_CAPTURA} caracteres.` };
  try {
    const db = await crearClienteServidor();
    const { id } = await crearCaptura(db, { userId: sesion.user.id, canal: "App", texto: limpio });
    programarProcesamiento(id, sesion.user.id);
    refrescar();
    return { ok: true, id };
  } catch {
    return { ok: false, error: "No se pudo guardar la anotación. Inténtalo de nuevo." };
  }
}

export async function reintentarCapturaAccion(id: string): Promise<Resultado> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!UUID.test(id)) return { ok: false, error: "Datos no válidos" };
  try {
    const db = await crearClienteServidor();
    // Condicional: solo desde 'error' o 'procesando' atascada (>2 min); dos clics seguidos no
    // procesan dos veces porque el update renueva updated_at.
    const { data, error } = await db
      .from("capturas")
      .update({ estado: "procesando", error_detalle: null })
      .eq("id", id)
      .or(filtroReintentable(limiteAtascada()))
      .select("id");
    if (error) throw new Error(error.code);
    if (!data?.length) return { ok: false, error: "Esa anotación no se puede reintentar ahora." };
    programarProcesamiento(id, sesion.user.id);
  } catch {
    return { ok: false, error: GENERICO };
  }
  refrescar();
  return { ok: true };
}

export async function descartarCapturaAccion(id: string): Promise<Resultado> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!UUID.test(id)) return { ok: false, error: "Datos no válidos" };
  try {
    const db = await crearClienteServidor();
    const { data, error } = await db
      .from("capturas")
      .update({ estado: "descartada" })
      .eq("id", id)
      .or(filtroDescartable(limiteAtascada()))
      .select("id");
    if (error) throw new Error(error.code);
    if (!data?.length) return { ok: false, error: "Esa anotación ya no se puede descartar." };
  } catch {
    return { ok: false, error: GENERICO };
  }
  refrescar();
  return { ok: true };
}

function mensajeAplicar(e: { code?: string; message?: string }): string {
  const m = e.message ?? "";
  if (/ya fue aplicada/.test(m)) return "Esta anotación ya fue aplicada.";
  if (/no está pendiente/.test(m)) return "Esta anotación ya no está pendiente de aprobación.";
  if (/no existe/.test(m)) return "Esa anotación ya no existe.";
  if (/ciclo/.test(m)) return "El cambio de jefe crearía un ciclo en el organigrama. Ajusta la acción o quítala.";
  if (e.code === "23514" || e.code === "23502" || e.code === "22023") {
    return "Alguna acción tiene datos que no se pueden guardar (por ejemplo, un campo vacío o una fecha inválida). Revisa las tarjetas.";
  }
  return GENERICO;
}

// Las acciones llegan del cliente (editadas por el usuario): se re-validan aquí con zod y cada
// updated_at se ancla a la propuesta guardada. Lo que no pertenece al usuario termina en
// conflictos dentro de SQL.
export async function aprobarCapturaAccion(id: string, acciones: unknown): Promise<ResultadoAprobar> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!UUID.test(id)) return { ok: false, error: "Datos no válidos" };
  try {
    const db = await crearClienteServidor();
    const { data: captura, error: eLectura } = await db
      .from("capturas")
      .select("estado, propuesta_json")
      .eq("id", id)
      .maybeSingle();
    if (eLectura) throw new Error(eLectura.code);
    if (!captura) return { ok: false, error: "Esa anotación ya no existe." };
    if (captura.estado === "aplicada") return { ok: false, error: "Esta anotación ya fue aplicada." };
    if (captura.estado !== "pendiente_aprobacion") {
      return { ok: false, error: "Esta anotación ya no está pendiente de aprobación." };
    }
    const v = validarAccionesAprobacion(acciones, captura.propuesta_json);
    if (!v.ok) {
      return { ok: false, error: v.error.startsWith("salida no válida") ? "Alguna acción tiene datos no válidos." : v.error };
    }
    const { data, error } = await db.rpc("aplicar_captura", {
      p_captura_id: id,
      p_acciones: v.acciones as unknown as Json,
    });
    if (error) return { ok: false, error: mensajeAplicar(error) };
    const r = data as { aplicadas?: number; conflictos?: unknown[] } | null;
    refrescar();
    return { ok: true, aplicadas: r?.aplicadas ?? 0, conflictos: r?.conflictos?.length ?? 0 };
  } catch {
    return { ok: false, error: GENERICO };
  }
}
