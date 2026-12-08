import type { SupabaseClient } from "@supabase/supabase-js";
import Papa from "papaparse";
import type { Database } from "@/lib/db/types";
import { CATEGORIAS, type PersonaResumen } from "./personas";

type Db = SupabaseClient<Database>;

import { LIMITE_BYTES, LIMITE_FILAS } from "./importacion-limites";

export { LIMITE_BYTES, LIMITE_FILAS };

export const COLUMNAS = [
  "nombre",
  "cargo",
  "area",
  "categoria",
  "reporta_a",
  "cumpleanos_dd_mm",
  "apodos_descriptores",
  "datos_clave",
  "email",
  "telefono",
] as const;

export type FilaCsv = {
  linea: number;
  nombre: string;
  cargo: string;
  area: string;
  categoria: string;
  reporta_a: string;
  cumpleanos: { dia: number; mes: number } | null;
  apodos_descriptores: string;
  datos_clave: string[];
  email: string;
  telefono: string;
};

export type ErrorCsv = { linea: number; mensaje: string };

export type PlanImport = {
  nuevas: FilaCsv[];
  actualizadas: { id: string; fila: FilaCsv }[];
  // conservaJefe: persona existente que mantiene su jefe actual.
  jefesNoEncontrados: { nombre: string; reporta_a: string; conservaJefe?: true }[];
  ambiguas: { nombre: string; candidatos: string[] }[];
  ciclos: string[][];
};

// Misma normalización que public.normalizar en SQL (minúsculas y sin acentos), más
// espacios recortados y colapsados.
export function normalizarNombre(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const DIAS_POR_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function leerCumpleanos(texto: string): { dia: number; mes: number } | null | "error" {
  if (!texto) return null;
  const m = /^(\d{1,2})\/(\d{1,2})$/.exec(texto);
  if (!m) return "error";
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > DIAS_POR_MES[mes - 1]) return "error";
  return { dia, mes };
}

export function parsearCsv(texto: string): { filas: FilaCsv[]; errores: ErrorCsv[] } {
  const vacio = (mensaje: string) => ({ filas: [], errores: [{ linea: 0, mensaje }] });
  if (new TextEncoder().encode(texto).length > LIMITE_BYTES) {
    return vacio("El archivo supera 1 MB. Divídelo en partes más pequeñas.");
  }

  const limpio = texto.replace(/^﻿/, "");
  const r = Papa.parse<string[]>(limpio, { header: false, skipEmptyLines: false });
  const filasCrudas = r.data;
  const [encabezado, ...cuerpo] = filasCrudas;
  if (!encabezado) return vacio("El archivo está vacío.");

  const indice = encabezado.map((c) => normalizarNombre(c).replace(/ /g, "_"));
  const faltan = COLUMNAS.filter((c) => !indice.includes(c));
  if (faltan.length > 0) {
    return vacio(`Faltan columnas: ${faltan.join(", ")}. Usa la plantilla.`);
  }
  const col = (fila: string[], nombre: (typeof COLUMNAS)[number]) => (fila[indice.indexOf(nombre)] ?? "").trim();

  const datos = cuerpo
    .map((celdas, i) => ({ celdas, linea: i + 2 }))
    .filter(({ celdas }) => celdas.some((c) => c.trim() !== ""));
  if (datos.length > LIMITE_FILAS) {
    return vacio(`El archivo tiene ${datos.length} filas. El máximo es 2.000 filas.`);
  }

  const filas: FilaCsv[] = [];
  const errores: ErrorCsv[] = [];
  const vistos = new Set<string>();

  for (const { celdas, linea } of datos) {
    const nombre = col(celdas, "nombre");
    const error = (mensaje: string) => errores.push({ linea, mensaje });
    if (!nombre) {
      error("Falta el nombre.");
      continue;
    }
    if (nombre.length > 200) {
      error("El nombre es demasiado largo.");
      continue;
    }
    const clave = normalizarNombre(nombre);
    if (vistos.has(clave)) {
      error(`El nombre "${nombre}" está repetido en el archivo.`);
      continue;
    }
    const categoria = col(celdas, "categoria");
    if (categoria && !(CATEGORIAS as readonly string[]).includes(categoria)) {
      error(`Categoría no válida: "${categoria}". Usa: ${CATEGORIAS.join(", ")}.`);
      continue;
    }
    const cumple = leerCumpleanos(col(celdas, "cumpleanos_dd_mm"));
    if (cumple === "error") {
      error("Cumpleaños no válido. Usa el formato dd/mm con una fecha real, por ejemplo 09/12.");
      continue;
    }
    const email = col(celdas, "email");
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      error(`Correo no válido: "${email}".`);
      continue;
    }
    vistos.add(clave);
    filas.push({
      linea,
      nombre,
      cargo: col(celdas, "cargo"),
      area: col(celdas, "area"),
      categoria,
      reporta_a: col(celdas, "reporta_a"),
      cumpleanos: cumple,
      apodos_descriptores: col(celdas, "apodos_descriptores"),
      datos_clave: col(celdas, "datos_clave")
        .split(";")
        .map((d) => d.trim())
        .filter(Boolean),
      email,
      telefono: col(celdas, "telefono"),
    });
  }
  return { filas, errores };
}

// Forma de p_plan de public.importar_personas (ver el comentario en la migración).
// jefe_tipo: "yo" = nodo raíz; "ninguno" = sin jefe; "clave" = otra entrada del plan
// (jefe_ref es su clave); "id" = persona existente (jefe_ref es su id);
// "mantener" = no tocar el jefe actual (persona existente cuyo jefe no se encontró).
export type EntradaPlan = {
  clave: string;
  id: string | null;
  nombre: string;
  cargo: string;
  area: string;
  categoria: string;
  apodos_descriptores: string;
  email: string;
  telefono: string;
  cumpleanos_dia: number | null;
  cumpleanos_mes: number | null;
  datos_clave: string[];
  jefe_tipo: "yo" | "ninguno" | "clave" | "id" | "mantener";
  jefe_ref: string | null;
};
export type PlanSql = { personas: EntradaPlan[] };

type Jefe = Pick<EntradaPlan, "jefe_tipo" | "jefe_ref">;

function analizar(filas: FilaCsv[], existentes: PersonaResumen[], yoId: string) {
  const porNombre = new Map<string, PersonaResumen[]>();
  for (const e of existentes) {
    const k = normalizarNombre(e.nombre);
    porNombre.set(k, [...(porNombre.get(k) ?? []), e]);
  }

  const plan: PlanImport = { nuevas: [], actualizadas: [], jefesNoEncontrados: [], ambiguas: [], ciclos: [] };
  // Cada fila aplicable recibe una clave temporal; su nodo es el id existente o la clave.
  const aplicables: { fila: FilaCsv; clave: string; id: string | null }[] = [];
  const ambiguasCsv = new Set<string>();
  const indiceCsv = new Map<string, { clave: string; id: string | null } | null>();

  filas.forEach((fila, i) => {
    const k = normalizarNombre(fila.nombre);
    const candidatos = porNombre.get(k) ?? [];
    if (candidatos.length > 1) {
      plan.ambiguas.push({ nombre: fila.nombre, candidatos: candidatos.map((c) => c.id) });
      ambiguasCsv.add(k);
      indiceCsv.set(k, null);
      return;
    }
    const clave = `c${i}`;
    const id = candidatos[0]?.id ?? null;
    if (id) plan.actualizadas.push({ id, fila });
    else plan.nuevas.push(fila);
    aplicables.push({ fila, clave, id });
    indiceCsv.set(k, { clave, id });
  });

  const jefes = new Map<string, Jefe>();
  const nodoJefe = new Map<string, string | null | undefined>(); // clave del nodo -> nodo del jefe (grafo de ciclos)
  const ambiguasJefe = new Set<string>();

  for (const { fila, clave, id } of aplicables) {
    const r = fila.reporta_a.trim();
    let jefe: Jefe;
    let destino: string | null | undefined;
    // Sin jefe resoluble: una persona existente conserva el suyo; una nueva queda sin jefe.
    const sinJefe: Jefe = id ? { jefe_tipo: "mantener", jefe_ref: null } : { jefe_tipo: "ninguno", jefe_ref: null };
    const sinDestino = id ? undefined : null;
    if (r === "") {
      jefe = { jefe_tipo: "yo", jefe_ref: null };
      destino = yoId;
    } else if (r === "-") {
      jefe = { jefe_tipo: "ninguno", jefe_ref: null };
      destino = null;
    } else {
      const k = normalizarNombre(r);
      const enCsv = indiceCsv.get(k);
      const enBase = porNombre.get(k) ?? [];
      if (enCsv) {
        jefe = { jefe_tipo: "clave", jefe_ref: enCsv.clave };
        destino = enCsv.id ?? enCsv.clave;
      } else if (enCsv === null || ambiguasCsv.has(k)) {
        // El jefe es una fila ambigua: ya está en ambiguas y bloquea la importación.
        jefe = sinJefe;
        destino = sinDestino;
      } else if (enBase.length === 1) {
        jefe = { jefe_tipo: "id", jefe_ref: enBase[0].id };
        destino = enBase[0].id;
      } else if (enBase.length > 1) {
        if (!ambiguasJefe.has(k)) {
          ambiguasJefe.add(k);
          plan.ambiguas.push({ nombre: r, candidatos: enBase.map((c) => c.id) });
        }
        jefe = sinJefe;
        destino = sinDestino;
      } else {
        plan.jefesNoEncontrados.push(
          id ? { nombre: fila.nombre, reporta_a: r, conservaJefe: true } : { nombre: fila.nombre, reporta_a: r },
        );
        jefe = sinJefe;
        destino = sinDestino;
      }
    }
    jefes.set(clave, jefe);
    nodoJefe.set(id ?? clave, destino);
  }

  // Grafo final: lo existente conserva su jefe, salvo lo que el CSV reasigna.
  const nombres = new Map<string, string>();
  const siguiente = new Map<string, string | null>();
  for (const e of existentes) {
    nombres.set(e.id, e.nombre);
    siguiente.set(e.id, e.jefe_id);
  }
  for (const { fila, clave, id } of aplicables) {
    const nodo = id ?? clave;
    nombres.set(nodo, fila.nombre);
    // undefined = conserva el jefe actual (ya cargado desde existentes)
    const d = nodoJefe.get(nodo);
    if (d !== undefined) siguiente.set(nodo, d);
    else if (!id) siguiente.set(nodo, null);
  }

  const vistos = new Set<string>();
  const enRuta = new Set<string>();
  const hechos = new Set<string>();
  for (const { id, clave } of aplicables) {
    const ruta: string[] = [];
    let actual: string | null | undefined = id ?? clave;
    while (actual && !hechos.has(actual)) {
      if (enRuta.has(actual)) {
        const ciclo = ruta.slice(ruta.indexOf(actual));
        const firma = [...ciclo].sort().join("|");
        if (!vistos.has(firma)) {
          vistos.add(firma);
          plan.ciclos.push(ciclo.map((n) => nombres.get(n) ?? n));
        }
        break;
      }
      enRuta.add(actual);
      ruta.push(actual);
      actual = siguiente.get(actual);
    }
    for (const n of ruta) hechos.add(n);
    enRuta.clear();
  }

  const entradas: EntradaPlan[] = aplicables.map(({ fila, clave, id }) => ({
    clave,
    id,
    nombre: fila.nombre,
    cargo: fila.cargo,
    area: fila.area,
    categoria: fila.categoria,
    apodos_descriptores: fila.apodos_descriptores,
    email: fila.email,
    telefono: fila.telefono,
    cumpleanos_dia: fila.cumpleanos?.dia ?? null,
    cumpleanos_mes: fila.cumpleanos?.mes ?? null,
    datos_clave: fila.datos_clave,
    ...(jefes.get(clave) as Jefe),
  }));

  return { plan, sql: { personas: entradas } satisfies PlanSql };
}

export function planImport(filas: FilaCsv[], existentes: PersonaResumen[], yoId: string): PlanImport {
  return analizar(filas, existentes, yoId).plan;
}

// Carga útil para public.importar_personas. Las filas ambiguas no se incluyen.
export function planParaAplicar(filas: FilaCsv[], existentes: PersonaResumen[], yoId: string): PlanSql {
  return analizar(filas, existentes, yoId).sql;
}

// La función SQL todavía no está en src/lib/db/types.ts (se generará tras aplicar la
// migración), así que se llama con un cast mínimo. Quitar el cast al regenerar los tipos.
type RpcSinTipos = {
  rpc(
    fn: "importar_personas",
    args: { p_plan: PlanSql },
  ): PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;
};

export type ResultadoImportacion = { creadas: number; actualizadas: number };

export async function aplicarImportacion(db: Db, plan: PlanSql): Promise<ResultadoImportacion> {
  const { data, error } = await (db as unknown as RpcSinTipos).rpc("importar_personas", { p_plan: plan });
  if (error) throw new Error(`No se pudo importar (${error.code ?? "sin código"})`, { cause: error });
  const r = data as Partial<ResultadoImportacion> | null;
  return { creadas: r?.creadas ?? 0, actualizadas: r?.actualizadas ?? 0 };
}
