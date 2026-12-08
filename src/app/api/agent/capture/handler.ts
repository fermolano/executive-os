import { autenticarAgente, metadatosPeticion } from "@/lib/agents/autenticar";
import { respuestaJson, respuestaTexto } from "@/lib/agents/respuestas";
import type { AgentRepo, ResultadoAcceso } from "@/lib/agents/tipos";
import { MAX_CAPTURA } from "@/lib/services/capturas";

export type DepsCaptura = {
  repo: AgentRepo;
  crearCaptura: (userId: string, texto: string) => Promise<{ id: string }>;
};

// Tope de bytes que se leen del cuerpo: 5.000 caracteres ocupan hasta 4 bytes cada uno, más el sobre JSON.
const MAX_BYTES_CUERPO = MAX_CAPTURA * 4 + 1024;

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
    const auth = await autenticarAgente(req, "capture:write", deps.repo, { registrarExito: false });
    if (!auth.ok) return respuestaTexto(auth.status, auth.mensaje);

    const meta = metadatosPeticion(req);
    const quien = { user_id: auth.userId, token_id: auth.tokenId };
    const registrar = (estado_http: number, resultado: ResultadoAcceso, tamano: number | null) =>
      deps.repo.registrar({ ...meta, ...quien, estado_http, resultado, tamano_cuerpo: tamano });

    const declarado = Number(req.headers.get("content-length"));
    if (Number.isFinite(declarado) && declarado > MAX_BYTES_CUERPO) {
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
      await registrar(202, "ok", tamano);
      return respuestaJson(202, { id });
    } catch {
      // Sin detalle del error: podría arrastrar el texto de la captura.
      await registrar(500, "error", tamano);
      return respuestaTexto(500, "Error interno al guardar la captura. Intenta de nuevo.");
    }
  };
}
