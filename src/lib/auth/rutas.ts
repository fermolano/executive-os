export type Aal = "aal1" | "aal2" | null;
export type SesionAcceso = { aal: Aal; tieneFactor: boolean };
export type DecisionAcceso =
  | "permitir"
  | "login"
  | "mfa-verificar"
  | "mfa-enrolar"
  | "hoy";

// El manifest PWA lo pide el navegador sin credenciales.
const PREFIJOS_PUBLICOS = ["/login", "/api/agent", "/api/cron", "/manifest.webmanifest"];

function coincide(path: string, prefijo: string): boolean {
  return path === prefijo || path.startsWith(`${prefijo}/`);
}

export function esRutaPublica(path: string): boolean {
  return PREFIJOS_PUBLICOS.some((p) => coincide(path, p));
}

export function decidirAcceso(path: string, sesion: SesionAcceso): DecisionAcceso {
  // Las rutas de API públicas se autentican con su propio secreto.
  if (
    coincide(path, "/api/agent") ||
    coincide(path, "/api/cron") ||
    coincide(path, "/manifest.webmanifest")
  ) {
    return "permitir";
  }
  if (coincide(path, "/login")) {
    // Con AAL2 ya no hay nada que hacer en login.
    return sesion.aal === "aal2" ? "hoy" : "permitir";
  }
  if (sesion.aal === null) return "login";
  if (sesion.aal === "aal1") {
    return sesion.tieneFactor ? "mfa-verificar" : "mfa-enrolar";
  }
  return "permitir";
}
