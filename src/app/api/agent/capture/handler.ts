import { autenticarAgente, metadatosPeticion, tamanoSeguro } from "@/lib/agents/autenticar";
import { respuestaError500, respuestaJson, respuestaTexto } from "@/lib/agents/respuestas";
import type { AgentRepo, ResultadoAcceso } from "@/lib/agents/tipos";
import { MAX_CAPTURA } from "@/lib/services/capturas";

export type DepsCaptura = {
  repo: AgentRepo;
  crearCaptura: (userId: string, texto: string) => Promise<{ id: string }>;
  // Programa la clasificación (en producción, con after()); no debe bloquear la respuesta 202.
  encolarProceso?: (capturaId: string, userId: string) => void;
};

// Tope de bytes: JSON con caracteres no ASCII escapados (\uXXXX o pares sustitutos) ocupa hasta 12 bytes
// por carácter. El límite real de 5.000 caracteres se comprueba sobre el texto extraído.
const MAX_BYTES_CUERPO = MAX_CAPTURA * 12 + 1024;

const MENSAJE_500 = "Error interno. No se procesó la solicitud; intenta de nuevo.";

type Extraccion = { texto: string } | { error: 400 | 413; mensaje: string };

function extraerTexto(cuerpo: string, tipo: string): Extraccion {
  let texto: unknown = cuerpo;
  if (/\bapplication\/json\b/i.test(tipo)) {
    try {
      const json: unknown = JSON.parse(cuerpo);
      texto = typeof json === "object" && json !== null ? (json as { texto?: unknown }).texto : undefined;
    } catch {
      return { error: 400, mensaje: "El cuerpo no es JSON válido. Envía {\"texto\": \"...\"} o texto plano." };
    }
    if (typeof texto !== "string") {
      return { error: 400, mensaje: "Falta el campo \"texto\" (cadena) en el JSON." };
    }
  }
  const limpio = (texto as string).trim();
  if (limpio.length === 0) return { error: 400, mensaje: "El texto está vacío." };
  if (Array.from(limpio).length > MAX_CAPTURA) {
    return { error: 413, mensaje: `El texto supera el máximo de ${MAX_CAPTURA} caracteres.` };
  }
  return { texto: limpio };
}

export function crearHandlerCaptura(deps: DepsCaptura) {
  return async function POST(req: Request): Promise<Response> {
    // Una sola lectura: en producción el getter crea el cliente admin.
    let repo: AgentRepo | null = null;
    try {
      repo = deps.repo;
      const auth = await autenticarAgente(req, "capture:write", repo, { registrarExito: false });
      if (!auth.ok) return respuestaTexto(auth.status, auth.mensaje);

      const meta = metadatosPeticion(req);
      const quien = { user_id: auth.userId, token_id: auth.tokenId };
      const registrar = (estado_http: number, resultado: ResultadoAcceso, tamano: number | null) =>
        repo!.registrar({ ...meta, ...quien, estado_http, resultado, tamano_cuerpo: tamanoSeguro(tamano) });

      const declarado = Number(req.headers.get("content-length"));
      if (req.headers.has("content-length") && Number.isFinite(declarado) && declarado > MAX_BYTES_CUERPO) {
        await registrar(413, "entrada_invalida", declarado);
        return respuestaTexto(413, `El cuerpo supera el máximo de ${MAX_CAPTURA} caracteres.`);
      }

      let cuerpo: string;
      try {
        cuerpo = await req.text();
      } catch {
        await registrar(400, "entrada_invalida", null);
        return respuestaTexto(400, "No se pudo leer el cuerpo de la solicitud.");
      }
      const tamano = new TextEncoder().encode(cuerpo).length;

      const r = extraerTexto(cuerpo, req.headers.get("content-type") ?? "");
      if ("error" in r) {
        await registrar(r.error, "entrada_invalida", tamano);
        return respuestaTexto(r.error, r.mensaje);
      }

      try {
        const { id } = await deps.crearCaptura(auth.userId, r.texto);
        try {
          deps.encolarProceso?.(id, auth.userId);
        } catch {
          // La captura ya existe; queda en 'procesando' y se puede reintentar desde la app.
        }
        await registrar(202, "ok", tamano);
        return respuestaJson(202, { id });
      } catch {
        // Sin detalle del error: podría arrastrar el texto de la captura.
        await registrar(500, "error", tamano);
        return respuestaError500("Error interno al guardar la anotación. Intenta de nuevo.");
      }
    } catch {
      // Fallo del repo o del registro: mensaje fijo, sin detalle; el log se intenta una vez.
      try {
        await repo?.registrar({ ...metadatosPeticion(req), user_id: null, token_id: null, estado_http: 500, resultado: "error" });
      } catch {
        /* sin más recurso */
      }
      return respuestaError500(MENSAJE_500);
    }
  };
}
