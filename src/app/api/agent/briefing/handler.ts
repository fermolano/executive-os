import { autenticarAgente, metadatosPeticion } from "@/lib/agents/autenticar";
import { respuestaTexto } from "@/lib/agents/respuestas";
import type { AgentRepo } from "@/lib/agents/tipos";
import { renderBriefingTexto } from "@/lib/briefing/texto";
import type { Briefing } from "@/lib/briefing/tipos";

export type DepsBriefing = {
  repo: AgentRepo;
  obtener: (userId: string) => Promise<{ briefing: Briefing; incluirDetallePersonal: boolean }>;
};

export function crearHandlerBriefing(deps: DepsBriefing) {
  return async function GET(req: Request): Promise<Response> {
    const auth = await autenticarAgente(req, "briefing:read", deps.repo, { registrarExito: false });
    if (!auth.ok) return respuestaTexto(auth.status, auth.mensaje);

    const meta = { ...metadatosPeticion(req), user_id: auth.userId, token_id: auth.tokenId };
    try {
      const { briefing, incluirDetallePersonal } = await deps.obtener(auth.userId);
      const texto = renderBriefingTexto(briefing, { incluirDetallePersonal });
      await deps.repo.registrar({ ...meta, estado_http: 200, resultado: "ok" });
      return respuestaTexto(200, texto);
    } catch {
      await deps.repo.registrar({ ...meta, estado_http: 500, resultado: "error" });
      return respuestaTexto(500, "Error interno al generar el briefing. No se entregó información; reporta la falla.");
    }
  };
}
