"use server";

import type { ReactNode } from "react";
import { FichaPersona } from "@/components/persona/ficha";
import { crearProveedorLlm } from "@/lib/ai/elegir-proveedor";
import type { LlmProvider } from "@/lib/ai/proveedor";
import { verificarAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { buscarTodo, type ResultadosBusqueda } from "@/lib/services/busqueda";
import { resolverConsulta } from "@/lib/services/consulta";
import { buscarPersonasConRelevancia, obtenerCascada, obtenerNombreJefe, type PersonaResumen } from "@/lib/services/personas";

const NO_AUTORIZADO = "Tu sesión no está verificada. Vuelve a iniciar sesión.";
const GENERICO = "No se pudo completar la consulta. Inténtalo de nuevo.";
const MAX_CONSULTA = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ResultadoConsultaUi =
  | { ok: true; tipo: "ficha"; ficha: ReactNode }
  | { ok: true; tipo: "candidatos"; candidatos: PersonaResumen[] }
  | { ok: true; tipo: "no_soportada"; mensaje: string }
  | { ok: false; error: string };

// Sin clave o proveedor caído, la consulta degrada a búsqueda directa (resolverConsulta atrapa el fallo).
function proveedor(): Pick<LlmProvider, "resolverConsulta"> {
  try {
    return crearProveedorLlm();
  } catch {
    return {
      resolverConsulta() {
        return Promise.reject(new Error("proveedor_no_disponible"));
      },
    };
  }
}

async function fichaDe(db: Awaited<ReturnType<typeof crearClienteServidor>>, personaId: string): Promise<ReactNode | null> {
  const data = await obtenerCascada(db, personaId, true);
  if (!data || data.persona.es_yo) return null;
  const jefe = await obtenerNombreJefe(db, data.persona.jefe_id);
  return <FichaPersona data={data} jefe={jefe} incluirEquipo />;
}

export async function consultarAccion(texto: string): Promise<ResultadoConsultaUi> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const limpio = typeof texto === "string" ? texto.trim() : "";
  if (!limpio) return { ok: false, error: "Escribe una pregunta." };
  if (limpio.length > MAX_CONSULTA) return { ok: false, error: `Máximo ${MAX_CONSULTA} caracteres.` };
  try {
    const db = await crearClienteServidor();
    const r = await resolverConsulta(limpio, { llm: proveedor(), buscar: (t) => buscarPersonasConRelevancia(db, t) });
    if (r.tipo === "no_soportada") return { ok: true, tipo: "no_soportada", mensaje: r.mensaje };
    if (r.tipo === "candidatos") return { ok: true, tipo: "candidatos", candidatos: r.candidatos };
    const ficha = await fichaDe(db, r.personaId);
    if (!ficha) return { ok: true, tipo: "candidatos", candidatos: [] };
    return { ok: true, tipo: "ficha", ficha };
  } catch {
    return { ok: false, error: GENERICO };
  }
}

// El usuario eligió una candidata: ficha directa, sin LLM.
export async function fichaPersonaAccion(personaId: string): Promise<ResultadoConsultaUi> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!UUID.test(personaId)) return { ok: false, error: "Datos no válidos" };
  try {
    const db = await crearClienteServidor();
    const ficha = await fichaDe(db, personaId);
    if (!ficha) return { ok: false, error: "Esa persona ya no existe." };
    return { ok: true, tipo: "ficha", ficha };
  } catch {
    return { ok: false, error: GENERICO };
  }
}

export async function buscarGlobalAccion(
  texto: string,
): Promise<{ ok: true; resultados: ResultadosBusqueda } | { ok: false; error: string }> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (typeof texto !== "string" || texto.length > 200) return { ok: false, error: "Datos no válidos" };
  try {
    return { ok: true, resultados: await buscarTodo(await crearClienteServidor(), texto) };
  } catch {
    return { ok: false, error: "No se pudo buscar." };
  }
}
