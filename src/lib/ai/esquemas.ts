import { z } from "zod";

export type ItemAbierto = {
  tipo: "pendiente" | "pregunta" | "delegado" | "recordatorio";
  id: string;
  titulo: string;
  persona_id?: string | null;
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

export const AccionCrearSchema = z.discriminatedUnion("tipo", [
  PersonaNueva,
  NotaPersona,
  Recordatorio,
  Pregunta,
  Pendiente,
  Delegado,
]);
export type AccionCrear = z.infer<typeof AccionCrearSchema>;

// Task 10 amplía la unión con las acciones de cerrar/actualizar.
export const AccionSchema = AccionCrearSchema;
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

export function validarPropuesta(
  raw: unknown,
  ctx: { personaIds: Set<string> },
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
    if (ref && "id" in ref && !ctx.personaIds.has(ref.id)) motivo = "persona inexistente";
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
