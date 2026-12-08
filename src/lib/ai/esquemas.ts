import { z } from "zod";

export const TABLAS_ITEM = ["pendientes", "delegados", "preguntas", "recordatorios_persona"] as const;
export type TablaItem = (typeof TABLAS_ITEM)[number];

// Ítem abierto que entra al contexto del prompt (persona = nombre, no id).
export type ItemAbierto = {
  id: string;
  tabla: TablaItem;
  titulo: string;
  persona: string | null;
  fecha: string | null;
  updated_at: string;
};

const fechaIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "fecha ISO YYYY-MM-DD")
  .refine(esFechaReal, "fecha inexistente");

function esFechaReal(s: string): boolean {
  const [a, m, d] = s.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

// Persona: existente, nueva en la misma captura, o ambigua (varios candidatos).
export const PersonaRefSchema = z.union([
  z.object({ id: z.string() }),
  z.object({ nueva_ref: z.string() }),
  z.object({ ambigua: z.array(z.string()).max(10) }),
]);
export type PersonaRef = z.infer<typeof PersonaRefSchema>;

const personaOpcional = PersonaRefSchema.nullable();

const PersonaNueva = z.object({
  tipo: z.literal("persona_nueva"),
  ref: z.string(),
  nombre: z.string(),
  cargo: z.string(),
  area: z.string(),
  categoria: z.enum(["Interno", "Junta Directiva", "Proveedor", "Cliente", "Aliado/Externo"]),
  apodos_descriptores: z.string(),
  datos_clave: z.array(z.string()),
});

const NotaPersona = z.object({
  tipo: z.literal("nota_persona"),
  persona: PersonaRefSchema,
  nota: z.string(),
  tipo_nota: z.enum(["Personal", "Reunion_1a1", "Nota_Rapida"]),
});

const Recordatorio = z.object({
  tipo: z.literal("recordatorio"),
  persona: PersonaRefSchema,
  motivo: z.string(),
  fecha_objetivo: fechaIso,
  dias_anticipacion: z.number().int(),
  recurrencia: z.enum(["Unico", "Anual"]),
});

const Pregunta = z.object({
  tipo: z.literal("pregunta"),
  persona: personaOpcional,
  pregunta: z.string(),
  tema: z.string(),
  area: z.string(),
  es_critica: z.boolean(),
});

const Pendiente = z.object({
  tipo: z.literal("pendiente"),
  persona: personaOpcional,
  titulo: z.string(),
  notas: z.string(),
  prioridad: z.enum(["Alta", "Media", "Baja"]),
  fecha_limite: fechaIso.nullable(),
});

const Delegado = z.object({
  tipo: z.literal("delegado"),
  persona: PersonaRefSchema,
  tarea: z.string(),
  fecha_limite: fechaIso,
  fecha_checkin: fechaIso.nullable(),
});

const MAX_DIA_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function cumpleValido(dia: number | null | undefined, mes: number | null | undefined): boolean {
  if (dia === undefined && mes === undefined) return true;
  if (dia === undefined || mes === undefined) return false;
  if (dia === null || mes === null) return dia === mes;
  return Number.isInteger(dia) && Number.isInteger(mes) && mes >= 1 && mes <= 12 && dia >= 1 && dia <= MAX_DIA_MES[mes - 1];
}

// Ref a un registro existente. updated_at lo fija el servidor con el valor real (no el del LLM).
const refDe = <T extends readonly [string, ...string[]]>(tablas: T) =>
  z.object({ tabla: z.enum(tablas), id: z.string(), updated_at: z.string() });

const CerrarItem = z.object({
  tipo: z.literal("cerrar_item"),
  ref: refDe(["pendientes", "delegados", "recordatorios_persona"] as const),
  nota: z.string().optional(),
});

const ResponderPregunta = z.object({
  tipo: z.literal("responder_pregunta"),
  ref: refDe(["preguntas"] as const),
  respuesta: z.string().refine((r) => r.trim().length > 0, "respuesta vacía"),
});

const CambiosPersona = z
  .object({
    cargo: z.string().optional(),
    area: z.string().optional(),
    jefe_id: z.string().nullable().optional(),
    cumpleanos_dia: z.number().int().nullable().optional(),
    cumpleanos_mes: z.number().int().nullable().optional(),
    apodos_descriptores: z.string().optional(),
  })
  .refine((c) => cumpleValido(c.cumpleanos_dia, c.cumpleanos_mes), "cumpleaños incompleto o inválido");

const ActualizarPersona = z
  .object({
    tipo: z.literal("actualizar_persona"),
    ref: refDe(["personas"] as const),
    cambios: CambiosPersona,
    datos_clave_agregar: z.array(z.string()).optional(),
    datos_clave_quitar: z.array(z.string()).optional(),
  })
  .refine(
    (a) =>
      Object.values(a.cambios).some((v) => v !== undefined) ||
      (a.datos_clave_agregar ?? []).length > 0 ||
      (a.datos_clave_quitar ?? []).length > 0,
    "sin cambios",
  );

const CambiosItem = z
  .object({
    fecha_limite: fechaIso.optional(),
    fecha_checkin: fechaIso.optional(),
    prioridad: z.enum(["Alta", "Media", "Baja"]).optional(),
    persona_id: z.string().nullable().optional(),
  })
  .refine((c) => Object.values(c).some((v) => v !== undefined), "sin cambios");

const ActualizarItem = z.object({
  tipo: z.literal("actualizar_item"),
  ref: refDe(["pendientes", "delegados", "preguntas"] as const),
  cambios: CambiosItem,
});

export const AccionCrearSchema = z.discriminatedUnion("tipo", [
  PersonaNueva,
  NotaPersona,
  Recordatorio,
  Pregunta,
  Pendiente,
  Delegado,
]);
export type AccionCrear = z.infer<typeof AccionCrearSchema>;

export const AccionSchema = z.discriminatedUnion("tipo", [
  PersonaNueva,
  NotaPersona,
  Recordatorio,
  Pregunta,
  Pendiente,
  Delegado,
  CerrarItem,
  ResponderPregunta,
  ActualizarPersona,
  ActualizarItem,
]);
export type Accion = z.infer<typeof AccionSchema>;

export const PropuestaSchema = z.object({
  acciones: z.array(AccionSchema).max(20),
  resumen: z.string(),
});

export type Descartada = { tipo: string; motivo: string };
export type Propuesta = { acciones: Accion[]; resumen: string; descartadas: Descartada[] };

function resumenIssues(error: z.ZodError): string {
  // Solo rutas y códigos: los mensajes pueden citar valores de la captura.
  const partes = error.issues.slice(0, 5).map((i) => `${i.path.join(".") || "(raíz)"}:${i.code}`);
  return `salida no válida (${partes.join(", ")})`;
}

export type ContextoValidacion = {
  personaIds: Set<string>;
  // Ítems abiertos reales: las acciones con ref a otro ítem se validan contra ellos.
  items?: ItemAbierto[];
  // updated_at de cada persona (para actualizar_persona).
  versionesPersonas?: Map<string, string>;
};

// Devuelve el motivo de descarte, o null si la acción con ref es válida (y fija su updated_at real).
function revisarAccionConRef(a: Accion, ctx: ContextoValidacion): string | null {
  if (!("ref" in a) || typeof a.ref !== "object") return null;
  const ref = a.ref as { tabla: string; id: string; updated_at: string };
  if (ref.tabla === "personas") {
    if (!ctx.personaIds.has(ref.id)) return "persona inexistente";
    ref.updated_at = ctx.versionesPersonas?.get(ref.id) ?? "";
  } else {
    const item = ctx.items?.find((i) => i.id === ref.id && i.tabla === ref.tabla);
    if (!item) return "ítem inexistente";
    ref.updated_at = item.updated_at;
  }
  if (a.tipo === "actualizar_persona") {
    const j = a.cambios.jefe_id;
    if (j && (j === ref.id || !ctx.personaIds.has(j))) return "jefe inválido";
  }
  if (a.tipo === "actualizar_item") {
    const c = a.cambios;
    if (c.persona_id && !ctx.personaIds.has(c.persona_id)) return "persona inexistente";
    const t = a.ref.tabla;
    if (c.prioridad !== undefined && t !== "pendientes") return "campo no aplicable";
    if (c.fecha_checkin !== undefined && t !== "delegados") return "campo no aplicable";
    if (c.fecha_limite !== undefined && t === "preguntas") return "campo no aplicable";
    if (c.persona_id === null && t === "delegados") return "campo no aplicable";
  }
  return null;
}

export function validarPropuesta(
  raw: unknown,
  ctx: ContextoValidacion,
): { ok: true; propuesta: Propuesta } | { ok: false; error: string } {
  let dato = raw;
  if (typeof raw === "string") {
    try {
      dato = JSON.parse(raw);
    } catch {
      return { ok: false, error: "la salida no es JSON" };
    }
  }
  const r = PropuestaSchema.safeParse(dato);
  if (!r.success) return { ok: false, error: resumenIssues(r.error) };

  const nuevas = new Set(
    r.data.acciones.flatMap((a) => (a.tipo === "persona_nueva" ? [a.ref] : [])),
  );
  const descartadas: Descartada[] = [];
  const acciones: Accion[] = [];
  for (const a of r.data.acciones) {
    const ref = "persona" in a ? a.persona : null;
    let motivo: string | null = null;
    if ("ref" in a) motivo = revisarAccionConRef(a, ctx);
    else if (ref && "id" in ref && !ctx.personaIds.has(ref.id)) motivo = "persona inexistente";
    else if (ref && "nueva_ref" in ref && !nuevas.has(ref.nueva_ref)) motivo = "persona nueva no declarada";
    else if (ref && "ambigua" in ref) {
      // Se quitan los candidatos inexistentes; con 0 se descarta y con 1 deja de ser ambigua.
      const validos = ref.ambigua.filter((id) => ctx.personaIds.has(id));
      if (validos.length === 0) motivo = "sin candidatos válidos";
      else if (validos.length === 1) (a as { persona: PersonaRef | null }).persona = { id: validos[0] };
      else ref.ambigua = validos;
    }
    if (motivo) descartadas.push({ tipo: a.tipo, motivo });
    else acciones.push(a);
  }
  return { ok: true, propuesta: { acciones, resumen: r.data.resumen, descartadas } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AccionesAprobacionSchema = z.array(AccionSchema).min(1).max(20);

// Re-validación en el servidor de las acciones enviadas por el cliente (posiblemente editadas):
// esquema zod, uuids, personas resueltas, y updated_at forzado al de la propuesta guardada.
export function validarAccionesAprobacion(
  raw: unknown,
  propuestaGuardada: unknown,
): { ok: true; acciones: Accion[] } | { ok: false; error: string } {
  const r = AccionesAprobacionSchema.safeParse(raw);
  if (!r.success) return { ok: false, error: resumenIssues(r.error) };

  const guardadas = new Map<string, string>();
  const lista = (propuestaGuardada as { acciones?: unknown } | null)?.acciones;
  if (Array.isArray(lista)) {
    for (const g of lista) {
      const ref = (g as { ref?: { tabla?: unknown; id?: unknown; updated_at?: unknown } })?.ref;
      if (ref && typeof ref.tabla === "string" && typeof ref.id === "string" && typeof ref.updated_at === "string") {
        guardadas.set(`${ref.tabla}:${ref.id}`, ref.updated_at);
      }
    }
  }
  const nuevas = new Set(r.data.flatMap((a) => (a.tipo === "persona_nueva" ? [a.ref] : [])));
  const esUuid = (v: string) => UUID.test(v);

  for (const a of r.data) {
    if ("persona" in a && a.persona) {
      const p = a.persona;
      if ("ambigua" in p) return { ok: false, error: "Elige la persona en las acciones marcadas." };
      if ("id" in p && !esUuid(p.id)) return { ok: false, error: "Persona no válida." };
      if ("nueva_ref" in p && !nuevas.has(p.nueva_ref)) return { ok: false, error: "Persona nueva no declarada." };
    }
    if ("ref" in a && typeof a.ref === "object") {
      if (!esUuid(a.ref.id)) return { ok: false, error: "Registro no válido." };
      const guardada = guardadas.get(`${a.ref.tabla}:${a.ref.id}`);
      if (guardada === undefined) return { ok: false, error: "La acción no coincide con la propuesta." };
      a.ref.updated_at = guardada;
    }
    if (a.tipo === "actualizar_persona" && a.cambios.jefe_id && !esUuid(a.cambios.jefe_id)) {
      return { ok: false, error: "Jefe no válido." };
    }
    if (a.tipo === "actualizar_item" && a.cambios.persona_id && !esUuid(a.cambios.persona_id)) {
      return { ok: false, error: "Persona no válida." };
    }
  }
  return { ok: true, acciones: r.data };
}

export const ConsultaSchema = z.object({
  intencion: z.enum(["persona_operativa", "buscar_persona", "no_soportada"]),
  persona_texto: z.string(),
});
export type Consulta = z.infer<typeof ConsultaSchema>;
