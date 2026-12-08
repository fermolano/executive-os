import { hashToken } from "./tokens";
import type { AgentRepo, EntradaLog, Permiso, ResultadoAcceso } from "./tipos";

export const LIMITE_POR_MINUTO = 30;

export type ResultadoAuth =
  | { ok: true; userId: string; tokenId: string }
  | {
      ok: false;
      status: 401 | 403 | 429 | 503;
      resultado: ResultadoAcceso;
      mensaje: string;
    };

const MAX_INTEGER_PG = 2_147_483_647;

// El tamaño declarado lo controla el cliente: fuera del rango integer de Postgres haría fallar el insert del log.
export function tamanoSeguro(n: number | null): number | null {
  return n !== null && Number.isInteger(n) && n >= 0 && n <= MAX_INTEGER_PG ? n : null;
}

// Metadatos de la petición para el registro; nunca el cuerpo.
export function metadatosPeticion(req: Request): Omit<EntradaLog, "user_id" | "token_id" | "estado_http" | "resultado"> {
  const reenviado = req.headers.get("x-forwarded-for");
  const ip = reenviado ? reenviado.split(",")[0].trim() || null : null;
  const cabecera = req.headers.get("content-length");
  const largo = cabecera === null || cabecera.trim() === "" ? NaN : Number(cabecera);
  return {
    ruta: new URL(req.url).pathname,
    metodo: req.method,
    ip,
    user_agent: req.headers.get("user-agent"),
    tamano_cuerpo: tamanoSeguro(Number.isNaN(largo) ? null : largo),
  };
}

function extraerToken(req: Request): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "");
  return m ? m[1] : null;
}

// Registra exactamente una entrada por solicitud. Con registrarExito = false, el éxito
// lo registra la ruta al terminar (con su estado y tamaño reales); los fallos siempre se registran aquí.
export async function autenticarAgente(
  req: Request,
  permiso: Permiso,
  repo: AgentRepo,
  opts: { registrarExito?: boolean } = {},
): Promise<ResultadoAuth> {
  const meta = metadatosPeticion(req);

  const fallar = async (
    status: 401 | 403 | 429 | 503,
    resultado: ResultadoAcceso,
    mensaje: string,
    quien: { user_id: string | null; token_id: string | null },
  ): Promise<ResultadoAuth> => {
    await repo.registrar({ ...meta, ...quien, estado_http: status, resultado });
    return { ok: false, status, resultado, mensaje };
  };
  const anonimo = { user_id: null, token_id: null };

  const token = extraerToken(req);
  if (!token) {
    return fallar(401, "token_invalido", "Falta el encabezado Authorization: Bearer <token>. No se entregó información.", anonimo);
  }

  const fila = await repo.buscarTokenPorHash(hashToken(token));
  if (!fila) {
    return fallar(401, "token_invalido", "Token no válido. No se entregó información.", anonimo);
  }
  const quien = { user_id: fila.user_id, token_id: fila.id };

  if (fila.revocado_at) {
    return fallar(401, "token_revocado", "Este token fue revocado. No se entregó información.", quien);
  }
  if (!fila.alcances.includes(permiso)) {
    return fallar(403, "permiso_insuficiente", "Este token no tiene permiso para este recurso.", quien);
  }
  if (!(await repo.agentesActivos(fila.user_id))) {
    return fallar(503, "agentes_desactivados", "El acceso de agentes está desactivado por el usuario.", quien);
  }
  const desde = new Date(Date.now() - 60_000);
  if ((await repo.accesosRecientes(fila.id, desde)) >= LIMITE_POR_MINUTO) {
    return fallar(429, "limite_excedido", "Demasiadas solicitudes: el límite es de 30 por minuto. Intenta de nuevo en un minuto.", quien);
  }

  await repo.marcarUso(fila.id);
  if (opts.registrarExito !== false) {
    await repo.registrar({ ...meta, ...quien, estado_http: 200, resultado: "ok" });
  }
  return { ok: true, userId: fila.user_id, tokenId: fila.id };
}
