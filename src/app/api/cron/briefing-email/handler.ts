import { timingSafeEqual } from "node:crypto";
import { renderBriefingCorreo } from "@/lib/briefing/correo";
import type { Briefing } from "@/lib/briefing/tipos";
import { respuestaError500, respuestaJson, respuestaTexto } from "@/lib/agents/respuestas";

export type Destinatario = { user_id: string; correo: string; incluirDetallePersonal: boolean };

export type DepsCronBriefing = {
  listarDestinatarios: () => Promise<Destinatario[]>;
  obtenerBriefing: (userId: string) => Promise<Briefing>;
  enviarCorreo: (p: { para: string; asunto: string; html: string; texto: string }) => Promise<void>;
};

function secretoValido(recibido: string, esperado: string): boolean {
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function crearHandlerCronBriefing(deps: DepsCronBriefing) {
  return async function GET(req: Request): Promise<Response> {
    const secreto = process.env.CRON_SECRET;
    if (!secreto) return respuestaError500("Error interno de configuración.");

    const cabecera = req.headers.get("authorization") ?? "";
    const m = /^Bearer (.+)$/.exec(cabecera);
    if (!m || !secretoValido(m[1], secreto)) return respuestaTexto(401, "No autorizado.");

    let destinatarios: Destinatario[];
    try {
      destinatarios = await deps.listarDestinatarios();
    } catch {
      console.error("briefing-email: fallo al listar destinatarios");
      return respuestaError500("Error interno.");
    }

    let enviados = 0;
    let fallidos = 0;
    for (const d of destinatarios) {
      try {
        const briefing = await deps.obtenerBriefing(d.user_id);
        const { asunto, html, texto } = renderBriefingCorreo(briefing, {
          incluirDetallePersonal: d.incluirDetallePersonal,
        });
        await deps.enviarCorreo({ para: d.correo, asunto, html, texto });
        enviados++;
      } catch {
        fallidos++;
        // Solo conteo: sin contenido, sin correo, sin mensaje del error.
        console.error("briefing-email: fallo de envío para un usuario");
      }
    }
    return respuestaJson(200, { enviados, fallidos });
  };
}
