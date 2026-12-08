import "server-only";
import { crearClienteAdmin } from "@/lib/db/admin";
import type { Briefing } from "@/lib/briefing/tipos";
import { enviarCorreo } from "@/lib/email/resend";
import { crearHandlerCronBriefing } from "./handler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const GET = crearHandlerCronBriefing({
  async listarDestinatarios() {
    const { data, error } = await crearClienteAdmin()
      .from("ajustes_usuario")
      .select("user_id, correo_briefing, briefing_incluye_detalle_personal")
      .not("correo_briefing", "is", null);
    if (error) throw new Error(`ajustes_usuario: ${error.code}`);
    return data.flatMap((r) =>
      r.correo_briefing
        ? [{ user_id: r.user_id, correo: r.correo_briefing, incluirDetallePersonal: r.briefing_incluye_detalle_personal }]
        : [],
    );
  },
  async obtenerBriefing(userId) {
    const { data, error } = await crearClienteAdmin().rpc("obtener_briefing", { p_user_id: userId });
    if (error) throw new Error(`obtener_briefing: ${error.code}`);
    return data as unknown as Briefing;
  },
  enviarCorreo,
});
