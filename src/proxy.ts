import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { decidirAcceso, type Aal } from "@/lib/auth/rutas";
import { clavePublicaSupabase, urlSupabase } from "@/lib/db/env";
import type { Database } from "@/lib/db/types";

const DESTINOS = {
  login: "/login",
  "mfa-verificar": "/login/mfa",
  "mfa-enrolar": "/login/mfa",
  hoy: "/hoy",
} as const;

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(urlSupabase(), clavePublicaSupabase(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of lista) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data: usuario } = await supabase.auth.getUser();
  let aal: Aal = null;
  let tieneFactor = false;
  if (usuario.user) {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    aal = (data?.currentLevel as Aal) ?? "aal1";
    tieneFactor = data?.nextLevel === "aal2";
  }

  const decision = decidirAcceso(request.nextUrl.pathname, { aal, tieneFactor });
  if (decision === "permitir") return response;

  const destino = request.nextUrl.clone();
  destino.pathname = DESTINOS[decision];
  destino.search = "";
  const redireccion = NextResponse.redirect(destino);
  for (const cookie of response.cookies.getAll()) redireccion.cookies.set(cookie);
  return redireccion;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
