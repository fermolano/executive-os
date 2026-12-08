"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verificarAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { cerrarDelegado, guardarNotasSeguimiento } from "@/lib/services/delegados";

export type Resultado = { ok: true } | { ok: false; error: string };

const NO_AUTORIZADO = "Tu sesión no está verificada. Vuelve a iniciar sesión.";
const uuid = z.uuid("Datos no válidos");

function refrescar() {
  revalidatePath("/delegados");
  revalidatePath("/personas", "layout"); // fichas de los responsables
  revalidatePath("/", "layout"); // contador de vencidos
}

export async function cerrarDelegadoAccion(id: string, estado: "Completado" | "Cancelado"): Promise<Resultado> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!uuid.safeParse(id).success || (estado !== "Completado" && estado !== "Cancelado")) {
    return { ok: false, error: "Datos no válidos" };
  }
  try {
    const db = await crearClienteServidor();
    if (!(await cerrarDelegado(db, id, estado))) return { ok: false, error: "Ese delegado ya no está abierto." };
  } catch {
    return { ok: false, error: "No se pudo actualizar el delegado. Inténtalo de nuevo." };
  }
  refrescar();
  return { ok: true };
}

export async function guardarNotasAccion(id: string, notas: string): Promise<Resultado> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!uuid.safeParse(id).success || typeof notas !== "string") return { ok: false, error: "Datos no válidos" };
  if (notas.length > 4000) return { ok: false, error: "Las notas son demasiado largas." };
  try {
    const db = await crearClienteServidor();
    if (!(await guardarNotasSeguimiento(db, id, notas.trim()))) return { ok: false, error: "No se encontró el delegado." };
  } catch {
    return { ok: false, error: "No se pudieron guardar las notas. Inténtalo de nuevo." };
  }
  refrescar();
  return { ok: true };
}
