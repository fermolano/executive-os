import { crearRepoAgentes } from "@/lib/agents/registro";
import { crearCapturaComoAgente } from "@/lib/agents/servicios";
import { crearHandlerCaptura } from "./handler";

export const dynamic = "force-dynamic";

export const POST = crearHandlerCaptura({
  get repo() {
    return crearRepoAgentes();
  },
  crearCaptura: crearCapturaComoAgente,
});
