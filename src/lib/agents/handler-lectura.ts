import { autenticarAgente, metadatosPeticion } from "@/lib/agents/autenticar";
import { respuestaError500, respuestaTexto } from "@/lib/agents/respuestas";
import type { AgentRepo, Permiso } from "@/lib/agents/tipos";

// Handler GET de lectura para agentes: autentica por alcance, responde texto plano y registra sin contenido.
export function crearHandlerLectura(deps: {
  repo: AgentRepo;
  alcance: Permiso;
  obtener: (userId: string, url: URL) => Promise<string>;
  mensaje500: string;
}) {
  return async function GET(req: Request): Promise<Response> {
    let repo: AgentRepo | null = null;
    let quien: { user_id: string | null; token_id: string | null } = { user_id: null, token_id: null };
    try {
      repo = deps.repo;
      const auth = await autenticarAgente(req, deps.alcance, repo, { registrarExito: false });
      if (!auth.ok) return respuestaTexto(auth.status, auth.mensaje);
      quien = { user_id: auth.userId, token_id: auth.tokenId };
      const texto = await deps.obtener(auth.userId, new URL(req.url));
      await repo.registrar({ ...metadatosPeticion(req), ...quien, estado_http: 200, resultado: "ok" });
      return respuestaTexto(200, texto);
    } catch {
      try {
        await repo?.registrar({ ...metadatosPeticion(req), ...quien, estado_http: 500, resultado: "error" });
      } catch {
        /* sin más recurso */
      }
      return respuestaError500(deps.mensaje500);
    }
  };
}
