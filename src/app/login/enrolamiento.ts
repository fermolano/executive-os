import type { SupabaseClient } from "@supabase/supabase-js";

export type Enrolamiento = { factorId: string; qr: string; secreto: string } | { error: string };

export const ERROR_YA_ENROLADO = "No se puede configurar un nuevo dispositivo desde esta sesión.";
const ERROR_QR = "No pude generar el código QR. Recarga la página para reintentar.";

type Auth = Pick<SupabaseClient["auth"], "mfa">;

// Defensa en profundidad: aunque GoTrue lo permitiera, no se enrola otro TOTP si ya hay uno
// VERIFICADO. Solo se borran los factores SIN verificar (intentos previos abandonados).
export async function prepararEnrolamiento(auth: Auth): Promise<Enrolamiento> {
  const { data: factores, error: errorLista } = await auth.mfa.listFactors();
  if (errorLista || !factores) return { error: ERROR_QR };
  const todos = factores.all ?? [];
  if (todos.some((f) => f.factor_type === "totp" && f.status === "verified")) {
    return { error: ERROR_YA_ENROLADO };
  }
  for (const f of todos) {
    if (f.factor_type === "totp" && f.status === "unverified") {
      await auth.mfa.unenroll({ factorId: f.id });
    }
  }
  const { data, error } = await auth.mfa.enroll({ factorType: "totp", friendlyName: "App de autenticación" });
  if (error || !data) return { error: ERROR_QR };
  return { factorId: data.id, qr: data.totp.qr_code, secreto: data.totp.secret };
}
