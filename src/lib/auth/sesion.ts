import "server-only";
import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/db/server";

export type ResultadoAal2 =
  | { ok: true; user: User }
  | { ok: false; destino: "/login" | "/login/mfa" };

// Variante sin redirect para server actions: devuelve el resultado y deja que la acción decida.
export async function verificarAal2(): Promise<ResultadoAal2> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, destino: "/login" };
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") return { ok: false, destino: "/login/mfa" };
  return { ok: true, user: data.user };
}

// Defensa en profundidad tras el proxy: redirige a /login o /login/mfa si la sesión no es aal2.
export async function requerirAal2(): Promise<User> {
  const r = await verificarAal2();
  if (!r.ok) redirect(r.destino);
  return r.user;
}
