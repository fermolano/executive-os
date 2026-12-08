import { crearHandlerLectura } from "@/lib/agents/handler-lectura";
import { modulosComoAgente, type TipoModulo } from "@/lib/agents/lectura";
import { crearRepoAgentes } from "@/lib/agents/registro";

export const dynamic = "force-dynamic";

const TIPOS: TipoModulo[] = ["preguntas", "pendientes", "delegados", "todos"];

export const GET = crearHandlerLectura({
  get repo() {
    return crearRepoAgentes();
  },
  alcance: "modulos:read",
  obtener: (userId, url) => {
    const tipo = (url.searchParams.get("tipo") ?? "todos") as TipoModulo;
    return modulosComoAgente(userId, TIPOS.includes(tipo) ? tipo : "todos");
  },
  mensaje500: "Error interno al leer los módulos. No se entregó información; reporta la falla.",
});
