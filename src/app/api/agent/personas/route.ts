import { crearHandlerLectura } from "@/lib/agents/handler-lectura";
import { personasComoAgente } from "@/lib/agents/lectura";
import { crearRepoAgentes } from "@/lib/agents/registro";

export const dynamic = "force-dynamic";

export const GET = crearHandlerLectura({
  get repo() {
    return crearRepoAgentes();
  },
  alcance: "personas:read",
  obtener: (userId, url) => personasComoAgente(userId, url.searchParams.get("q") ?? ""),
  mensaje500: "Error interno al buscar personas. No se entregó información; reporta la falla.",
});
