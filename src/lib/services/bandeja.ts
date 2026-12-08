import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import { AccionSchema, type Accion, type Descartada } from "@/lib/ai/esquemas";

type Db = SupabaseClient<Database>;

export type CapturaVista = {
  id: string;
  canal: string;
  creada: string;
  actualizada: string;
  estado: "procesando" | "pendiente_aprobacion" | "error";
  texto: string;
  error: string | null;
  acciones: Accion[];
  // Alineado con acciones: motivo guardado por aplicar_captura cuando la acción quedó en conflicto.
  conflictos: (string | null)[];
  descartadas: Descartada[];
  ilegibles: number;
  yaAplicadas: number;
};

export type Registro = {
  titulo: string;
  updated_at: string;
  abierto: boolean;
  // Valores actuales de las columnas que una acción puede cambiar (para "antes → después").
  actual: Record<string, unknown>;
};

type FilaCaptura = Pick<
  Database["public"]["Tables"]["capturas"]["Row"],
  "id" | "canal" | "created_at" | "updated_at" | "estado" | "texto_original" | "error_detalle" | "propuesta_json" | "aplicados_json"
>;

// Una captura en 'procesando' sin cambios durante más de 2 minutos se considera atascada
// (el proceso en segundo plano murió): se puede reintentar o descartar.
export const UMBRAL_ATASCADA_MS = 2 * 60 * 1000;

export function procesandoAtascada(estado: string, actualizada: string, ahora: number = Date.now()): boolean {
  if (estado !== "procesando") return false;
  const t = Date.parse(actualizada);
  return Number.isFinite(t) && ahora - t > UMBRAL_ATASCADA_MS;
}

export function limiteAtascada(ahora: number = Date.now()): string {
  return new Date(ahora - UMBRAL_ATASCADA_MS).toISOString();
}

// Filtros .or() de PostgREST para los updates condicionales de las acciones.
export function filtroReintentable(limiteIso: string): string {
  return `estado.eq.error,and(estado.eq.procesando,updated_at.lt.${limiteIso})`;
}

export function filtroDescartable(limiteIso: string): string {
  return `estado.in.(pendiente_aprobacion,error),and(estado.eq.procesando,updated_at.lt.${limiteIso})`;
}

// Pura: convierte la fila guardada en el modelo de la vista. Las acciones que ya no pasan el
// esquema se omiten y se cuentan (ilegibles) en vez de romper la página.
export function construirVista(f: FilaCaptura): CapturaVista {
  const p = (f.propuesta_json ?? {}) as { acciones?: unknown; descartadas?: unknown };
  const crudas = Array.isArray(p.acciones) ? p.acciones : [];
  const acciones: Accion[] = [];
  const conflictos: (string | null)[] = [];
  let ilegibles = 0;
  for (const cruda of crudas) {
    const r = AccionSchema.safeParse(cruda);
    if (!r.success) {
      ilegibles++;
      continue;
    }
    acciones.push(r.data);
    const c = (cruda as { conflicto?: unknown }).conflicto;
    conflictos.push(typeof c === "string" ? c : null);
  }
  return {
    id: f.id,
    canal: f.canal,
    creada: f.created_at,
    actualizada: f.updated_at,
    estado: f.estado as CapturaVista["estado"],
    texto: f.texto_original,
    error: f.error_detalle,
    acciones,
    conflictos,
    descartadas: Array.isArray(p.descartadas) ? (p.descartadas as Descartada[]) : [],
    ilegibles,
    yaAplicadas: Array.isArray(f.aplicados_json) ? f.aplicados_json.length : 0,
  };
}

export async function listarCapturasBandeja(db: Db): Promise<CapturaVista[]> {
  const { data, error } = await db
    .from("capturas")
    .select("id, canal, created_at, updated_at, estado, texto_original, error_detalle, propuesta_json, aplicados_json")
    .in("estado", ["procesando", "pendiente_aprobacion", "error"])
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`No se pudo leer la bandeja (${error.code ?? "sin código"})`);
  return (data ?? []).map(construirVista);
}

const ABIERTOS: Record<string, string[]> = {
  pendientes: ["Pendiente", "En progreso"],
  delegados: ["Abierto"],
  preguntas: ["Abierta"],
  recordatorios_persona: ["Pendiente"],
};

// Registros afectados por las acciones con ref: título, versión y valores actuales.
export async function cargarRegistros(db: Db, capturas: CapturaVista[]): Promise<Record<string, Registro>> {
  const ids: Record<string, Set<string>> = {};
  for (const c of capturas) {
    for (const a of c.acciones) {
      if ("ref" in a && typeof a.ref === "object") (ids[a.ref.tabla] ??= new Set()).add(a.ref.id);
    }
  }
  const salida: Record<string, Registro> = {};
  const pedir = async (tabla: "pendientes" | "delegados" | "preguntas" | "recordatorios_persona" | "personas") => {
    const lista = [...(ids[tabla] ?? [])];
    if (!lista.length) return;
    const { data, error } = await db.from(tabla).select("*").in("id", lista);
    if (error) throw new Error(`No se pudieron leer los registros (${error.code ?? "sin código"})`);
    for (const fila of (data ?? []) as Record<string, unknown>[]) {
      const estado = fila.estado as string | undefined;
      const titulo = String(fila.titulo ?? fila.tarea ?? fila.tema ?? fila.motivo ?? fila.nombre ?? "");
      salida[`${tabla}:${fila.id}`] = {
        titulo,
        updated_at: String(fila.updated_at),
        abierto: estado === undefined || ABIERTOS[tabla]?.includes(estado) === true,
        actual: fila,
      };
    }
  };
  await Promise.all(
    (["pendientes", "delegados", "preguntas", "recordatorios_persona", "personas"] as const).map(pedir),
  );
  return salida;
}

// ¿La acción ya no se puede aplicar? Por conflicto guardado o porque el registro cambió/se cerró.
export function motivoConflicto(a: Accion, guardado: string | null, registros: Record<string, Registro>): string | null {
  if (guardado) return guardado;
  if (!("ref" in a) || typeof a.ref !== "object") return null;
  const r = registros[`${a.ref.tabla}:${a.ref.id}`];
  if (!r) return "El registro ya no existe.";
  if (!r.abierto) return "Ya no está abierto.";
  if (Date.parse(r.updated_at) !== Date.parse(a.ref.updated_at)) {
    return "Cambió desde la propuesta.";
  }
  return null;
}
