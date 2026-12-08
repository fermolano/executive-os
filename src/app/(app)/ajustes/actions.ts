"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { generarToken } from "@/lib/agents/tokens";
import { verificarAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { revocarTokenEnDb } from "@/lib/services/agent-tokens";

export type ResultadoAccion = { ok: true } | { ok: false; error: string };
export type ResultadoToken = { ok: true; token: string } | { ok: false; error: string };

const NO_AUTORIZADO = "Tu sesión no está verificada. Vuelve a iniciar sesión.";
const ERROR_GENERICO = "No se pudo guardar. Inténtalo de nuevo.";

function zonaValida(z: string): boolean {
  try {
    new Intl.DateTimeFormat("es", { timeZone: z });
    return true;
  } catch {
    return false;
  }
}

const preferencias = z.object({
  zona_horaria: z.string().trim().min(1).refine(zonaValida, "Zona horaria no válida"),
  correo_briefing: z.union([z.literal(""), z.email()]),
  briefing_incluye_detalle_personal: z.boolean(),
  dias_alerta_cumpleanos: z.number().int().min(0).max(30),
});

export async function guardarPreferencias(
  entrada: z.input<typeof preferencias>,
): Promise<ResultadoAccion> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const p = preferencias.safeParse(entrada);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("ajustes_usuario").upsert(
    {
      user_id: sesion.user.id,
      zona_horaria: p.data.zona_horaria,
      correo_briefing: p.data.correo_briefing || null,
      briefing_incluye_detalle_personal: p.data.briefing_incluye_detalle_personal,
      dias_alerta_cumpleanos: p.data.dias_alerta_cumpleanos,
    },
    { onConflict: "user_id" },
  );
  if (error) return { ok: false, error: ERROR_GENERICO };
  revalidatePath("/ajustes");
  return { ok: true };
}

export async function cambiarAccesoAgentes(activo: boolean): Promise<ResultadoAccion> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (typeof activo !== "boolean") return { ok: false, error: "Datos no válidos" };

  const supabase = await crearClienteServidor();
  const { error } = await supabase
    .from("ajustes_usuario")
    .upsert({ user_id: sesion.user.id, acceso_agentes_activo: activo }, { onConflict: "user_id" });
  if (error) return { ok: false, error: ERROR_GENERICO };
  revalidatePath("/ajustes");
  return { ok: true };
}

const nuevoToken = z.object({
  nombre: z.string().trim().min(1, "Escribe un nombre").max(80, "El nombre es demasiado largo"),
  alcances: z
    .array(
      z.enum([
        "briefing:read",
        "capture:write",
        "consulta:read",
        "personas:read",
        "modulos:read",
        "pendientes:write",
        "delegados:write",
        "preguntas:write",
        "recordatorios:write",
      ]),
    )
    .min(1, "Marca al menos un alcance")
    .max(9),
});

// Guarda solo el hash y el prefijo; devuelve el token en claro una única vez.
export async function crearTokenAgente(entrada: z.input<typeof nuevoToken>): Promise<ResultadoToken> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const p = nuevoToken.safeParse(entrada);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };

  const alcances = [...new Set(p.data.alcances)];
  const { token, hash, prefijo } = generarToken();
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("agent_tokens").insert({
    user_id: sesion.user.id,
    nombre: p.data.nombre,
    permiso: alcances[0],
    alcances,
    token_hash: hash,
    prefijo,
  });
  if (error) return { ok: false, error: "No se pudo crear el token. Inténtalo de nuevo." };
  revalidatePath("/ajustes");
  return { ok: true, token };
}

export async function revocarToken(id: string): Promise<ResultadoAccion> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Datos no válidos" };

  const supabase = await crearClienteServidor();
  try {
    if (!(await revocarTokenEnDb(supabase, id))) {
      return { ok: false, error: "No se encontró un token activo para revocar." };
    }
  } catch {
    return { ok: false, error: "No se pudo revocar el token." };
  }
  revalidatePath("/ajustes");
  return { ok: true };
}
