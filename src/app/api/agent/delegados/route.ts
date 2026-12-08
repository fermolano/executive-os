import { escribirDelegado } from "@/lib/agents/escritura";
import { crearHandlerEscritura } from "@/lib/agents/handler-escritura";
import { crearRepoAgentes } from "@/lib/agents/registro";

export const dynamic = "force-dynamic";
export const POST = crearHandlerEscritura({ get repo() { return crearRepoAgentes(); }, alcance: "delegados:write", escribir: escribirDelegado });
