import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import { clavePublicaSupabase, urlSupabase } from "@/lib/db/env";

export function crearClienteNavegador(): SupabaseClient<Database> {
  return createBrowserClient<Database>(urlSupabase(), clavePublicaSupabase());
}
