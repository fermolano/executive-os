import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

type Db = SupabaseClient<Database>;
type Tabla<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];

export const CATEGORIAS = ["Interno", "Junta Directiva", "Proveedor", "Cliente", "Aliado/Externo"] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export type PersonaResumen = {
  id: string;
  nombre: string;
  apodos_descriptores: string;
  cargo: string;
  area: string;
  jefe_id: string | null;
};

export type PersonaDirectorio = PersonaResumen & {
  categoria: string;
  empresa_externa: string;
  activo: boolean;
};

const COLUMNAS_DIRECTORIO = "id, nombre, apodos_descriptores, cargo, area, jefe_id, categoria, empresa_externa, activo";

export type PersonaFicha = Omit<Tabla<"personas">, "busqueda"> & { dias_cumpleanos: number | null };
export type PreguntaFicha = Tabla<"preguntas">;
export type PendienteFicha = Tabla<"pendientes">;
export type DelegadoFicha = Database["public"]["Views"]["delegados_con_semaforo"]["Row"];
export type RecordatorioFicha = Tabla<"recordatorios_persona">;
export type NotaFicha = Tabla<"notas_persona">;

export type MiembroEquipo = {
  persona_id: string;
  nombre: string;
  cargo: string;
  area: string;
  profundidad: number;
  dias_cumpleanos: number | null;
  datos_clave: string[];
  preguntas: PreguntaFicha[];
  pendientes: PendienteFicha[];
  delegados: DelegadoFicha[];
  recordatorios: RecordatorioFicha[];
  ultima_nota: string | null;
};

// Forma que devuelve obtener_briefing_cascada (jsonb).
export type Cascada = {
  fecha: string;
  persona: PersonaFicha;
  temas_directos: {
    preguntas: PreguntaFicha[];
    pendientes: PendienteFicha[];
    delegados: DelegadoFicha[];
    recordatorios: RecordatorioFicha[];
    notas_recientes: NotaFicha[];
  };
  equipo: MiembroEquipo[];
};

function falla(paso: string, error: { code?: string } | null): never {
  throw new Error(`${paso} (${error?.code ?? "sin código"})`);
}

export async function obtenerYo(db: Db): Promise<{ id: string; nombre: string } | null> {
  const { data, error } = await db.from("personas").select("id, nombre").eq("es_yo", true).maybeSingle();
  if (error) falla("No se pudo leer el nodo yo", error);
  return data;
}

// Excluye el nodo "yo". Los inactivos solo se incluyen si se piden.
export async function listarPersonas(
  db: Db,
  { incluirInactivos = false, userId }: { incluirInactivos?: boolean; userId?: string } = {},
): Promise<PersonaDirectorio[]> {
  let consulta = db.from("personas").select(COLUMNAS_DIRECTORIO).eq("es_yo", false);
  // Con el cliente admin (agentes) RLS no aplica: el filtro por userId es obligatorio.
  if (userId) consulta = consulta.eq("user_id", userId);
  if (!incluirInactivos) consulta = consulta.eq("activo", true);
  const { data, error } = await consulta.order("nombre");
  if (error) falla("No se pudo leer el directorio", error);
  return data ?? [];
}

export async function buscarPersonas(db: Db, texto: string, limite = 20): Promise<string[]> {
  const t = texto.trim();
  if (!t) return [];
  const { data, error } = await db.rpc("buscar_personas", { p_texto: t, p_limite: limite });
  if (error) falla("No se pudo buscar", error);
  return (data ?? []).map((f) => f.persona_id);
}

// Igual que buscarPersonas pero con la relevancia (umbrales de la consulta "¿qué tengo con X?").
export async function buscarPersonasConRelevancia(
  db: Db,
  texto: string,
  limite = 8,
): Promise<(PersonaResumen & { relevancia: number })[]> {
  const t = texto.trim();
  if (!t) return [];
  const { data, error } = await db.rpc("buscar_personas", { p_texto: t, p_limite: limite });
  if (error) falla("No se pudo buscar", error);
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

export async function obtenerCascada(db: Db, personaId: string, incluirEquipo: boolean): Promise<Cascada | null> {
  const { data, error } = await db.rpc("obtener_briefing_cascada", {
    p_persona_id: personaId,
    p_incluir_equipo: incluirEquipo,
  });
  if (error) falla("No se pudo cargar la ficha", error);
  return (data as Cascada | null) ?? null;
}

export async function obtenerNombreJefe(db: Db, jefeId: string | null): Promise<{ id: string; nombre: string } | null> {
  if (!jefeId) return null;
  const { data } = await db.from("personas").select("id, nombre").eq("id", jefeId).maybeSingle();
  return data;
}

// Todo el organigrama activo (incluye al nodo yo) más las alertas por persona.
export async function obtenerFilasOrganigrama(
  db: Db,
): Promise<{ id: string; nombre: string; cargo: string; jefe_id: string | null; es_yo: boolean; cumpleanos_mes: number | null; cumpleanos_dia: number | null }[]> {
  const { data, error } = await db
    .from("personas")
    .select("id, nombre, cargo, jefe_id, es_yo, cumpleanos_mes, cumpleanos_dia")
    .eq("activo", true);
  if (error) falla("No se pudo leer el organigrama", error);
  return data ?? [];
}

export async function contarDelegadosVencidosPorPersona(db: Db): Promise<Record<string, number>> {
  const { data, error } = await db
    .from("delegados_con_semaforo")
    .select("persona_id")
    .eq("semaforo", "Vencido");
  if (error) falla("No se pudieron leer los delegados vencidos", error);
  const cuenta: Record<string, number> = {};
  for (const f of data ?? []) {
    if (f.persona_id) cuenta[f.persona_id] = (cuenta[f.persona_id] ?? 0) + 1;
  }
  return cuenta;
}

// Días hasta el próximo cumpleaños (misma regla que dias_hasta_cumpleanos en SQL).
export function diasHastaCumpleanos(mes: number | null, dia: number | null, hoyIso: string): number | null {
  if (mes === null || dia === null) return null;
  const [anio] = hoyIso.split("-").map(Number);
  const aMs = (iso: string) => {
    const [a, m, d] = iso.split("-").map(Number);
    return Date.UTC(a, m - 1, d);
  };
  const bisiesto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
  for (let i = 0; i < 2; i++) {
    const a = anio + i;
    const d = mes === 2 && dia === 29 && !bisiesto(a) ? 28 : dia;
    const fecha = Date.UTC(a, mes - 1, d);
    if (fecha >= aMs(hoyIso)) return Math.round((fecha - aMs(hoyIso)) / 86_400_000);
  }
  return null;
}

export { construirArbol } from "@/components/persona/arbol";
export type { NodoArbol } from "@/components/persona/arbol";
