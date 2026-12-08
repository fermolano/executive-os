import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

export const MAX_CAPTURA = 5000;

// Reutilizable con el cliente de sesión (app) o el admin (agentes, pasando el userId del token).
// Estado inicial: 'procesando' (recibida, sin clasificar); la clasificación llega en la Task 9.
export async function crearCaptura(
  db: SupabaseClient<Database>,
  { userId, canal, texto }: { userId: string; canal: "App" | "Instinct"; texto: string },
): Promise<{ id: string }> {
  const { data, error } = await db
    .from("capturas")
    .insert({ user_id: userId, canal, texto_original: texto, estado: "procesando" })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(`No se pudo crear la captura (${error?.code ?? "sin código"})`);
  }
  return { id: data.id };
}
