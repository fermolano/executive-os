export type Cabecera = { key: string; value: string };

function origenSupabase(): { https: string; wss: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return null; // El build debe pasar sin variables de entorno.
  try {
    const { host } = new URL(url);
    return { https: `https://${host}`, wss: `wss://${host}` };
  } catch {
    return null;
  }
}

export function cabecerasSeguridad(): Cabecera[] {
  const supabase = origenSupabase();
  const connect = ["'self'", ...(supabase ? [supabase.https, supabase.wss] : [])];
  const dev = process.env.NODE_ENV !== "production";

  const csp = [
    "default-src 'self'",
    // Sin nonces, Next 16 necesita 'unsafe-inline' para sus scripts de arranque
    // y de hidratación incrustados. 'unsafe-eval' solo en desarrollo (React/HMR).
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    // 'unsafe-inline' en estilos: Next, sonner y vaul inyectan <style> y atributos style.
    "style-src 'self' 'unsafe-inline'",
    // data: y blob: para el QR de TOTP (data URI SVG).
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connect.join(" ")}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "no-referrer" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  ];
}
