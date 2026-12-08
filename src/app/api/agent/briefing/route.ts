import { crearRepoAgentes } from "@/lib/agents/registro";
import { obtenerBriefingComoAgente } from "@/lib/agents/servicios";
import { crearHandlerBriefing } from "./handler";

export const dynamic = "force-dynamic";

export const GET = crearHandlerBriefing({
  get repo() {
    return crearRepoAgentes();
  },
  obtener: obtenerBriefingComoAgente,
});
