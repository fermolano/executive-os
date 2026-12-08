"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verificarAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { crearPregunta, responderPregunta } from "@/lib/services/preguntas";

export type Resultado = { ok: true } | { ok: false; error: string };

const NO_AUTORIZADO = "Tu sesión no está verificada. Vuelve a iniciar sesión.";
const uuid = z.uuid("Datos no válidos");

function refrescar() {
  revalidatePath("/preguntas");
  revalidatePath("/", "layout"); // contador de preguntas críticas
}

const nueva = z.object({
  tema: z.string().trim().min(1, "Escribe el tema").max(200, "El tema es demasiado largo"),
  pregunta: z.string().trim().max(2000, "La pregunta es demasiado larga"),
  area: z.string().trim().max(120, "El área es demasiado larga"),
  persona_id: z.union([uuid, z.null()]),
  es_critica: z.boolean(),
});

export async function crearPreguntaAccion(entrada: z.input<typeof nueva>): Promise<Resultado> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const n = nueva.safeParse(entrada);
  if (!n.success) return { ok: false, error: n.error.issues[0]?.message ?? "Datos no válidos" };
  try {
    const db = await crearClienteServidor();
    await crearPregunta(db, {
      userId: sesion.user.id,
      tema: n.data.tema,
      pregunta: n.data.pregunta,
      area: n.data.area,
      personaId: n.data.persona_id,
      esCritica: n.data.es_critica,
    });
  } catch {
    return { ok: false, error: "No se pudo guardar la pregunta. Inténtalo de nuevo." };
  }
  refrescar();
  return { ok: true };
}

export async function responderPreguntaAccion(id: string, respuesta: string): Promise<Resultado> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!uuid.safeParse(id).success || typeof respuesta !== "string") return { ok: false, error: "Datos no válidos" };
  const texto = respuesta.trim();
  if (!texto) return { ok: false, error: "Escribe la respuesta." };
  if (texto.length > 4000) return { ok: false, error: "La respuesta es demasiado larga." };
  try {
    const db = await crearClienteServidor();
    if (!(await responderPregunta(db, id, texto))) return { ok: false, error: "Esa pregunta ya no está abierta." };
  } catch {
    return { ok: false, error: "No se pudo guardar la respuesta. Inténtalo de nuevo." };
  }
  refrescar();
  return { ok: true };
}
