"use server";

import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/db/server";

export type EstadoForm = { error: string | null };

const ERROR_LOGIN = "Correo o contraseña incorrectos";
const ERROR_CODIGO = "El código no es válido. Revisa tu app e inténtalo de nuevo.";

export async function iniciarSesion(
  _previo: EstadoForm,
  datos: FormData,
): Promise<EstadoForm> {
  const correo = String(datos.get("correo") ?? "").trim();
  const clave = String(datos.get("clave") ?? "");
  if (!correo || !clave) return { error: ERROR_LOGIN };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: correo,
    password: clave,
  });
  // Mensaje genérico: nunca revelar si el correo existe.
  if (error) return { error: ERROR_LOGIN };
  redirect("/login/mfa");
}

export type Enrolamiento = {
  factorId: string;
  qr: string;
  secreto: string;
} | { error: string };

export async function iniciarEnrolamiento(): Promise<Enrolamiento> {
  const supabase = await crearClienteServidor();
  const { data: factores } = await supabase.auth.mfa.listFactors();
  // Limpia intentos previos sin verificar para poder enrolar de nuevo.
  for (const f of factores?.all ?? []) {
    if (f.factor_type === "totp" && f.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "App de autenticación",
  });
  if (error || !data) {
    return { error: "No pude generar el código QR. Recarga la página para reintentar." };
  }
  return { factorId: data.id, qr: data.totp.qr_code, secreto: data.totp.secret };
}

export async function verificarCodigo(
  _previo: EstadoForm,
  datos: FormData,
): Promise<EstadoForm> {
  const factorId = String(datos.get("factorId") ?? "");
  const codigo = String(datos.get("codigo") ?? "").replace(/\s/g, "");
  if (!factorId || !/^\d{6}$/.test(codigo)) return { error: ERROR_CODIGO };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: codigo });
  if (error) return { error: ERROR_CODIGO };

  const { data: usuario } = await supabase.auth.getUser();
  const email = usuario.user?.email ?? "";
  const meta = usuario.user?.user_metadata as { full_name?: string } | undefined;
  const nombre = meta?.full_name?.trim() || email.split("@")[0] || "Yo";
  const { error: errorInit } = await supabase.rpc("asegurar_inicializacion", {
    p_nombre: nombre,
  });
  if (errorInit) {
    return { error: "Entraste, pero no pude preparar tu espacio. Inténtalo de nuevo." };
  }
  redirect("/hoy");
}

export async function cerrarSesion(): Promise<void> {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}
