import "server-only";
import { crearClienteServidor } from "@/lib/db/server";
import { hoyEn } from "@/lib/fechas";

// "Hoy" en la zona del usuario (ajustes_usuario.zona_horaria), nunca en UTC del servidor.
export async function zonaDelUsuario(userId: string): Promise<string> {
  const db = await crearClienteServidor();
  const { data } = await db.from("ajustes_usuario").select("zona_horaria").eq("user_id", userId).maybeSingle();
  return data?.zona_horaria ?? "America/Bogota";
}

export async function hoyDelUsuario(userId: string): Promise<string> {
  return hoyEn(await zonaDelUsuario(userId));
}
