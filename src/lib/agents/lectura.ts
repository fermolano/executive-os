import "server-only";
import { LINEA_FIJA, limpiarTextoLibre, nombrePlano, plano } from "@/lib/briefing/texto";
import { crearProveedorLlm } from "@/lib/ai/elegir-proveedor";
import { crearClienteAdmin } from "@/lib/db/admin";
import { resolverConsulta } from "@/lib/services/consulta";
import { listarDelegadosAbiertos } from "@/lib/services/delegados";
import { listarPendientesAbiertos } from "@/lib/services/pendientes";
import { listarPersonas, obtenerCascada } from "@/lib/services/personas";
import { listarPreguntas } from "@/lib/services/preguntas";

type Db = ReturnType<typeof crearClienteAdmin>;

async function buscarConRelevancia(db: Db, userId: string, texto: string) {
  const { data, error } = await db.rpc("buscar_personas", { p_texto: texto, p_limite: 8, p_user_id: userId });
  if (error) throw new Error(`buscar_personas: ${error.code}`);
  return (data ?? []).map((f) => ({
    id: f.persona_id,
    nombre: f.nombre,
    apodos_descriptores: f.apodos_descriptores,
    cargo: f.cargo,
    area: f.area,
    jefe_id: null,
    relevancia: f.relevancia,
  }));
}

function cabecera(titulo: string): string {
  return `${LINEA_FIJA}\n${titulo}`;
}

// Consulta libre sobre personas: la IA solo interpreta la intención; la respuesta se arma con datos.
export async function consultarComoAgente(userId: string, texto: string): Promise<string> {
  const db = crearClienteAdmin();
  const r = await resolverConsulta(texto, {
    llm: crearProveedorLlm(),
    buscar: (t) => buscarConRelevancia(db, userId, t),
  });
  if (r.tipo === "no_soportada") return cabecera("Consulta no soportada") + `\n${r.mensaje}`;
  if (r.tipo === "candidatos") {
    if (r.candidatos.length === 0) return cabecera("Personas") + "\nNo encontré a nadie con ese nombre o descripción.";
    const lineas = r.candidatos.map((c) => `- ${nombrePlano(c.nombre)} (${plano(c.cargo)}${c.area ? `, ${plano(c.area)}` : ""})`);
    return cabecera("Candidatos") + `\nEncontré varias personas. Pide más detalle para abrir la ficha de una:\n${lineas.join("\n")}`;
  }
  const cascada = await obtenerCascada(db, r.personaId, true);
  if (!cascada) return cabecera("Personas") + "\nNo encontré la ficha de esa persona.";
  const p = cascada.persona;
  const t = cascada.temas_directos;
  const lineas = [
    `${nombrePlano(p.nombre)} (${plano(p.cargo)}${p.area ? `, ${plano(p.area)}` : ""})`,
    `Preguntas abiertas: ${t.preguntas.length}`,
    ...t.preguntas.map((q) => `- ${limpiarTextoLibre(q.tema ?? "")}${q.es_critica ? " (crítica)" : ""}`),
    `Pendientes abiertos: ${t.pendientes.length}`,
    ...t.pendientes.map((x) => `- ${limpiarTextoLibre(x.titulo ?? "")} (límite: ${x.fecha_limite ?? "sin fecha"})`),
    `Delegados abiertos: ${t.delegados.length}`,
    ...t.delegados.map((d) => `- ${limpiarTextoLibre(d.tarea ?? "")} (límite: ${d.fecha_limite ?? "sin fecha"})`),
    `Recordatorios próximos: ${t.recordatorios.length}`,
    ...t.recordatorios.map((x) => `- ${limpiarTextoLibre(x.motivo ?? "Sin motivo")} (${x.fecha_objetivo})`),
    `Su equipo: ${cascada.equipo.length} personas`,
    ...cascada.equipo.map((m) => `- ${nombrePlano(m.nombre)} (${plano(m.cargo)})`),
  ];
  return cabecera("Ficha de persona") + `\n${lineas.join("\n")}`;
}

export async function personasComoAgente(userId: string, texto: string): Promise<string> {
  const db = crearClienteAdmin();
  const q = texto.trim();
  const personas = q
    ? (await buscarConRelevancia(db, userId, q)).map((f) => ({ nombre: f.nombre, cargo: f.cargo, area: f.area }))
    : (await listarPersonas(db, { userId })).slice(0, 50).map((p) => ({ nombre: p.nombre, cargo: p.cargo, area: p.area }));
  if (personas.length === 0) return cabecera("Personas") + "\nNo encontré a nadie con ese nombre o descripción.";
  const lineas = personas.map((p) => `- ${nombrePlano(p.nombre)} (${plano(p.cargo)}${p.area ? `, ${plano(p.area)}` : ""})`);
  return cabecera("Personas") + `\n${lineas.join("\n")}`;
}

export type TipoModulo = "preguntas" | "pendientes" | "delegados" | "todos";

export async function modulosComoAgente(userId: string, tipo: TipoModulo): Promise<string> {
  const db = crearClienteAdmin();
  // Con el cliente admin no hay RLS: cada listado se acota al usuario del token.
  const secciones: string[] = [];
  if (tipo === "preguntas" || tipo === "todos") {
    const preguntas = (await listarPreguntas(db)).filter((q) => q.user_id === userId && q.estado === "Abierta");
    secciones.push(`Preguntas abiertas: ${preguntas.length}`, ...preguntas.map((q) => `- ${limpiarTextoLibre(q.tema ?? "")}${q.es_critica ? " (crítica)" : ""}${q.area ? ` [${plano(q.area)}]` : ""}`));
  }
  if (tipo === "pendientes" || tipo === "todos") {
    const pendientes = (await listarPendientesAbiertos(db)).filter((p) => p.user_id === userId);
    secciones.push(`Pendientes abiertos: ${pendientes.length}`, ...pendientes.map((p) => `- ${limpiarTextoLibre(p.titulo ?? "")} (prioridad ${plano(p.prioridad)}, límite: ${p.fecha_limite ?? "sin fecha"})`));
  }
  if (tipo === "delegados" || tipo === "todos") {
    const delegados = (await listarDelegadosAbiertos(db)).filter((d) => d.user_id === userId);
    secciones.push(`Delegados abiertos: ${delegados.length}`, ...delegados.map((d) => `- ${limpiarTextoLibre(d.tarea ?? "")} (${plano(d.semaforo)}, límite: ${d.fecha_limite})`));
  }
  return cabecera("Módulos") + `\n${secciones.join("\n")}`;
}
