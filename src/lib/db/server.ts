import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/lib/db/types";
import { clavePublicaSupabase, urlSupabase } from "@/lib/db/env";

export async function crearClienteServidor(): Promise<SupabaseClient<Database>> {
  const almacen = await cookies();
  return createServerClient<Database>(urlSupabase(), clavePublicaSupabase(), {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) {
            almacen.set(name, value, options);
          }
        } catch {
          // Llamado desde un Server Component: el proxy refresca la sesión.
        }
      },
    },
  });
}
