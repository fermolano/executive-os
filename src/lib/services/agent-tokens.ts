import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

// true si revocó una fila; false si no coincidió ninguna (no existe, no es tuya o ya estaba revocado).
export async function revocarTokenEnDb(db: SupabaseClient<Database>, id: string): Promise<boolean> {
  const { data, error } = await db
    .from("agent_tokens")
    .update({ revocado_at: new Date().toISOString() })
    .eq("id", id)
    .is("revocado_at", null)
    .select("id");
  if (error) throw new Error(`agent_tokens: ${error.code}`);
  return (data?.length ?? 0) > 0;
}
