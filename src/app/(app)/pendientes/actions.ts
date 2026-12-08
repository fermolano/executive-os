"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verificarAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { completarPendiente, delegarPendiente, ErrorDelegar } from "@/lib/services/pendientes";

export type Resultado = { ok: true } | { ok: false; error: string };

const NO_AUTORIZADO = "Tu sesión no está verificada. Vuelve a iniciar sesión.";
const uuid = z.uuid("Datos no válidos");
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");

function refrescar(personaId?: string) {
  revalidatePath("/pendientes");
  revalidatePath("/delegados");
  if (personaId) revalidatePath(`/personas/${personaId}`);
  revalidatePath("/", "layout"); // contadores del shell
}

export async function completarPendienteAccion(id: string): Promise<Resultado> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  try {
    const db = await crearClienteServidor();
    if (!(await completarPendiente(db, id))) return { ok: false, error: "Ese pendiente ya no está abierto." };
  } catch {
    return { ok: false, error: "No se pudo completar el pendiente. Inténtalo de nuevo." };
  }
  refrescar();
  return { ok: true };
}

const delegar = z
  .object({
    pendienteId: uuid,
    personaId: uuid,
    fechaLimite: fecha,
    fechaCheckin: z.union([fecha, z.null()]),
  })
  .refine((d) => d.fechaCheckin === null || d.fechaCheckin <= d.fechaLimite, {
    message: "El check-in no puede ser posterior a la fecha límite.",
  });

export async function delegarPendienteAccion(entrada: z.input<typeof delegar>): Promise<Resultado> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const d = delegar.safeParse(entrada);
  if (!d.success) return { ok: false, error: d.error.issues[0]?.message ?? "Datos no válidos" };
  try {
    const db = await crearClienteServidor();
    await delegarPendiente(db, d.data);
  } catch (e) {
    if (e instanceof ErrorDelegar) return { ok: false, error: e.message };
    return { ok: false, error: "No se pudo delegar. Inténtalo de nuevo." };
  }
  refrescar(d.data.personaId);
  return { ok: true };
}
