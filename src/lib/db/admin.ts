import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import { requerirEnv, urlSupabase } from "@/lib/db/env";

export function crearClienteAdmin(): SupabaseClient<Database> {
  const llave = requerirEnv(
    "SUPABASE_SECRET_KEY",
    process.env.SUPABASE_SECRET_KEY,
  );
  return createClient<Database>(urlSupabase(), llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
