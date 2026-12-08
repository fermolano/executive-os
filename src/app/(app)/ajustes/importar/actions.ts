"use server";

import { revalidatePath } from "next/cache";
import { verificarAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import {
  LIMITE_BYTES,
  aplicarImportacion,
  parsearCsv,
  planImport,
  planParaAplicar,
  type ErrorCsv,
  type PlanSql,
} from "@/lib/services/importacion";
import { listarPersonas, obtenerYo } from "@/lib/services/personas";

const NO_AUTORIZADO = "Tu sesión no está verificada. Vuelve a iniciar sesión.";

export type VistaPrevia = {
  nuevas: { linea: number; nombre: string; cargo: string; reporta_a: string }[];
  actualizadas: { linea: number; nombre: string; actual: string }[];
  jefesNoEncontrados: { nombre: string; reporta_a: string; conservaJefe?: true }[];
  ambiguas: { nombre: string; candidatos: string[] }[];
  ciclos: string[][];
  errores: ErrorCsv[];
  total: number;
};

export type ResultadoVistaPrevia = { ok: true; vista: VistaPrevia } | { ok: false; error: string };
export type ResultadoImportar = { ok: true; creadas: number; actualizadas: number } | { ok: false; error: string };

type Preparado =
  | { ok: false; error: string }
  | {
      ok: true;
      vista: VistaPrevia;
      sql: PlanSql;
      bloqueado: boolean;
      db: Awaited<ReturnType<typeof crearClienteServidor>>;
    };

// Lee el archivo subido y recalcula todo en el servidor: nunca se confía en un plan del cliente.
async function preparar(formData: FormData): Promise<Preparado> {
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) return { ok: false, error: "Elige un archivo CSV." };
  if (archivo.size > LIMITE_BYTES) return { ok: false, error: "El archivo supera 1 MB. Divídelo en partes más pequeñas." };

  const { filas, errores } = parsearCsv(await archivo.text());
  const fatal = errores.find((e) => e.linea === 0);
  if (fatal) return { ok: false, error: fatal.mensaje };

  const db = await crearClienteServidor();
  const yo = await obtenerYo(db);
  if (!yo) return { ok: false, error: "Aún no hay nodo raíz. Cierra sesión y vuelve a entrar para crearlo." };
  const existentes = await listarPersonas(db, { incluirInactivos: true });

  const plan = planImport(filas, existentes, yo.id);
  const sql = planParaAplicar(filas, existentes, yo.id);
  const porId = new Map(existentes.map((p) => [p.id, p]));
  const etiqueta = (id: string) => {
    const p = porId.get(id);
    return p ? [p.nombre, p.cargo].filter(Boolean).join(", ") : id;
  };

  const vista: VistaPrevia = {
    nuevas: plan.nuevas.map((f) => ({ linea: f.linea, nombre: f.nombre, cargo: f.cargo, reporta_a: f.reporta_a })),
    actualizadas: plan.actualizadas.map(({ id, fila }) => ({
      linea: fila.linea,
      nombre: fila.nombre,
      actual: porId.get(id)?.nombre ?? fila.nombre,
    })),
    jefesNoEncontrados: plan.jefesNoEncontrados,
    ambiguas: plan.ambiguas.map((a) => ({ nombre: a.nombre, candidatos: a.candidatos.map(etiqueta) })),
    ciclos: plan.ciclos,
    errores,
    total: sql.personas.length,
  };
  const bloqueado = plan.ambiguas.length > 0 || plan.ciclos.length > 0 || sql.personas.length === 0;
  return { ok: true, vista, sql, bloqueado, db };
}

export async function previsualizarImportacion(formData: FormData): Promise<ResultadoVistaPrevia> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  try {
    const p = await preparar(formData);
    return p.ok ? { ok: true, vista: p.vista } : p;
  } catch {
    return { ok: false, error: "No se pudo leer el archivo. Inténtalo de nuevo." };
  }
}

export async function confirmarImportacion(formData: FormData): Promise<ResultadoImportar> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  try {
    const p = await preparar(formData);
    if (!p.ok) return p;
    if (p.bloqueado) {
      return { ok: false, error: "Hay filas ambiguas, ciclos o ninguna fila válida. Corrige el archivo y vuelve a subirlo." };
    }
    const r = await aplicarImportacion(p.db, p.sql);
    revalidatePath("/personas");
    revalidatePath("/", "layout");
    return { ok: true, ...r };
  } catch {
    return { ok: false, error: "No se pudo importar. No se guardó ningún cambio." };
  }
}
