import { autenticarAgente, metadatosPeticion } from "@/lib/agents/autenticar";
import { respuestaError500, respuestaTexto } from "@/lib/agents/respuestas";
import type { AgentRepo } from "@/lib/agents/tipos";
import { renderBriefingTexto } from "@/lib/briefing/texto";
import type { Briefing } from "@/lib/briefing/tipos";

export type DepsBriefing = {
  repo: AgentRepo;
  obtener: (userId: string) => Promise<{ briefing: Briefing; incluirDetallePersonal: boolean }>;
};

const MENSAJE_500 = "Error interno al generar el briefing. No se entregó información; reporta la falla.";

export function crearHandlerBriefing(deps: DepsBriefing) {
  return async function GET(req: Request): Promise<Response> {
    // Una sola lectura: en producción el getter crea el cliente admin.
    let repo: AgentRepo | null = null;
    let quien: { user_id: string | null; token_id: string | null } = { user_id: null, token_id: null };
    try {
      repo = deps.repo;
      const auth = await autenticarAgente(req, "briefing:read", repo, { registrarExito: false });
      if (!auth.ok) return respuestaTexto(auth.status, auth.mensaje);
      quien = { user_id: auth.userId, token_id: auth.tokenId };

      const { briefing, incluirDetallePersonal } = await deps.obtener(auth.userId);
      const texto = renderBriefingTexto(briefing, { incluirDetallePersonal });
      await repo.registrar({ ...metadatosPeticion(req), ...quien, estado_http: 200, resultado: "ok" });
      return respuestaTexto(200, texto);
    } catch {
      // Mensaje fijo, sin detalle; el log se intenta una vez.
      try {
        await repo?.registrar({ ...metadatosPeticion(req), ...quien, estado_http: 500, resultado: "error" });
      } catch {
        /* sin más recurso */
      }
      return respuestaError500(MENSAJE_500);
    }
  };
}
