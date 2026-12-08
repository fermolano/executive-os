import { after } from "next/server";
import { crearRepoAgentes } from "@/lib/agents/registro";
import { crearCapturaComoAgente, procesarCapturaComoAgente } from "@/lib/agents/servicios";
import { crearHandlerCaptura } from "./handler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = crearHandlerCaptura({
  get repo() {
    return crearRepoAgentes();
  },
  crearCaptura: crearCapturaComoAgente,
  encolarProceso: (id, userId) => after(() => procesarCapturaComoAgente(id, userId)),
});
