import { crearHandlerLectura } from "@/lib/agents/handler-lectura";
import { consultarComoAgente } from "@/lib/agents/lectura";
import { crearRepoAgentes } from "@/lib/agents/registro";

export const dynamic = "force-dynamic";

export const GET = crearHandlerLectura({
  get repo() {
    return crearRepoAgentes();
  },
  alcance: "consulta:read",
  obtener: (userId, url) => consultarComoAgente(userId, url.searchParams.get("q") ?? ""),
  mensaje500: "Error interno al responder la consulta. No se entregó información; reporta la falla.",
});
