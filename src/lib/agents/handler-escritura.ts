import { autenticarAgente, metadatosPeticion, tamanoSeguro } from "@/lib/agents/autenticar";
import { respuestaError500, respuestaJson, respuestaTexto } from "@/lib/agents/respuestas";
import type { AgentRepo, Permiso, ResultadoAcceso } from "@/lib/agents/tipos";
import type { ResultadoEscritura } from "./escritura";

const MAX_BYTES = 16_384;

// Handler POST de escritura directa: autentica por alcance, valida el JSON y registra solo metadatos.
export function crearHandlerEscritura(deps: {
  repo: AgentRepo;
  alcance: Permiso;
  escribir: (userId: string, cuerpo: unknown) => Promise<ResultadoEscritura>;
}) {
  return async function POST(req: Request): Promise<Response> {
    let repo: AgentRepo | null = null;
    let quien: { user_id: string | null; token_id: string | null } = { user_id: null, token_id: null };
    try {
      repo = deps.repo;
      const auth = await autenticarAgente(req, deps.alcance, repo, { registrarExito: false });
      if (!auth.ok) return respuestaTexto(auth.status, auth.mensaje);
      quien = { user_id: auth.userId, token_id: auth.tokenId };
      const meta = metadatosPeticion(req);
      const registrar = (estado_http: number, resultado: ResultadoAcceso) =>
        repo!.registrar({ ...meta, ...quien, estado_http, resultado, tamano_cuerpo: tamanoSeguro(meta.tamano_cuerpo) });

      const cuerpoTexto = await req.text();
      if (cuerpoTexto.length > MAX_BYTES) {
        await registrar(413, "entrada_invalida");
        return respuestaTexto(413, "El cuerpo supera el máximo permitido.");
      }
      let cuerpo: unknown;
      try {
        cuerpo = JSON.parse(cuerpoTexto);
      } catch {
        await registrar(400, "entrada_invalida");
        return respuestaTexto(400, "El cuerpo no es JSON válido.");
      }
      const r = await deps.escribir(auth.userId, cuerpo);
      if (!r.ok) {
        await registrar(r.status, "entrada_invalida");
        return respuestaTexto(r.status, r.mensaje);
      }
      await registrar(200, "ok");
      return respuestaJson(200, { id: r.id, detalle: r.detalle });
    } catch {
      try {
        await repo?.registrar({ ...metadatosPeticion(req), ...quien, estado_http: 500, resultado: "error" });
      } catch {
        /* sin más recurso */
      }
      return respuestaError500("Error interno. No se procesó la solicitud; intenta de nuevo.");
    }
  };
}
