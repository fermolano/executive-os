// Respuestas de los endpoints de agentes: texto plano claro en errores, sin caché.
const TEXTO = "text/plain; charset=utf-8";

export function respuestaTexto(status: number, cuerpo: string): Response {
  return new Response(cuerpo, {
    status,
    headers: {
      "content-type": TEXTO,
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
      ...(status === 429 ? { "retry-after": "60" } : {}),
    },
  });
}

// Fallo interno: mensaje fijo, sin detalle del error.
export function respuestaError500(mensaje: string): Response {
  return respuestaTexto(500, mensaje);
}

export function respuestaJson(status: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
    },
  });
}
