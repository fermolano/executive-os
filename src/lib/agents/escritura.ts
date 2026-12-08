import "server-only";
import { z } from "zod";
import { crearClienteAdmin } from "@/lib/db/admin";
import { cerrarDelegado } from "@/lib/services/delegados";
import { completarPendiente, delegarPendiente } from "@/lib/services/pendientes";
import { crearPregunta, responderPregunta } from "@/lib/services/preguntas";
import { marcarRecordatorioHecho } from "@/lib/services/recordatorios";
import { hoyEn } from "@/lib/fechas";

type Db = ReturnType<typeof crearClienteAdmin>;

export type ResultadoEscritura = { ok: true; id: string; detalle: string } | { ok: false; status: 400 | 404; mensaje: string };

const uuid = z.uuid();
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const texto = (max: number) => z.string().trim().min(1).max(max);

// Con el cliente admin no hay RLS: ninguna operación toca filas de otro usuario.
async function esDelUsuario(db: Db, tabla: "pendientes" | "preguntas" | "delegados" | "recordatorios_persona", id: string, userId: string): Promise<boolean> {
  const { data, error } = await db.from(tabla).select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`No se pudo verificar la propiedad (${error.code})`);
  return !!data;
}

const pendienteCrear = z.object({
  accion: z.literal("crear"),
  titulo: texto(300),
  persona_id: uuid.nullable().optional(),
  fecha_limite: fecha.nullable().optional(),
  prioridad: z.enum(["Alta", "Media", "Baja"]).optional(),
});
const pendienteCompletar = z.object({ accion: z.literal("completar"), id: uuid });

export async function escribirPendiente(userId: string, cuerpo: unknown): Promise<ResultadoEscritura> {
  const db = crearClienteAdmin();
  const crear = pendienteCrear.safeParse(cuerpo);
  if (crear.success) {
    const { data, error } = await db
      .from("pendientes")
      .insert({ user_id: userId, titulo: crear.data.titulo, persona_id: crear.data.persona_id ?? null, fecha_limite: crear.data.fecha_limite ?? null, prioridad: crear.data.prioridad ?? "Media" })
      .select("id")
      .single();
    if (error || !data) return { ok: false, status: 400, mensaje: "No se pudo crear el pendiente. Revisa los datos." };
    return { ok: true, id: data.id, detalle: "Pendiente creado." };
  }
  const completar = pendienteCompletar.safeParse(cuerpo);
  if (completar.success) {
    if (!(await esDelUsuario(db, "pendientes", completar.data.id, userId))) return { ok: false, status: 404, mensaje: "No encontré ese pendiente." };
    const hecho = await completarPendiente(db, completar.data.id);
    return hecho ? { ok: true, id: completar.data.id, detalle: "Pendiente completado." } : { ok: false, status: 404, mensaje: "Ese pendiente ya no está abierto." };
  }
  return { ok: false, status: 400, mensaje: "Cuerpo no válido. Envía {\"accion\":\"crear\",\"titulo\":\"...\"} o {\"accion\":\"completar\",\"id\":\"...\"}." };
}

const delegadoCrear = z.object({
  pendiente_id: uuid,
  persona_id: uuid,
  fecha_limite: fecha,
  fecha_checkin: fecha.nullable().optional(),
});
const delegadoCerrar = z.object({ accion: z.literal("cerrar"), id: uuid, estado: z.enum(["Completado", "Cancelado"]) });

export async function escribirDelegado(userId: string, cuerpo: unknown): Promise<ResultadoEscritura> {
  const db = crearClienteAdmin();
  const crear = delegadoCrear.safeParse(cuerpo);
  if (crear.success) {
    if (!(await esDelUsuario(db, "pendientes", crear.data.pendiente_id, userId))) return { ok: false, status: 404, mensaje: "No encontré ese pendiente." };
    try {
      const id = await delegarPendiente(db, { pendienteId: crear.data.pendiente_id, personaId: crear.data.persona_id, fechaLimite: crear.data.fecha_limite, fechaCheckin: crear.data.fecha_checkin ?? null });
      return { ok: true, id, detalle: "Pendiente delegado." };
    } catch (e) {
      return { ok: false, status: 400, mensaje: e instanceof Error ? e.message : "No se pudo delegar." };
    }
  }
  const cerrar = delegadoCerrar.safeParse(cuerpo);
  if (cerrar.success) {
    if (!(await esDelUsuario(db, "delegados", cerrar.data.id, userId))) return { ok: false, status: 404, mensaje: "No encontré ese delegado." };
    const hecho = await cerrarDelegado(db, cerrar.data.id, cerrar.data.estado);
    return hecho ? { ok: true, id: cerrar.data.id, detalle: `Delegado ${cerrar.data.estado === "Completado" ? "completado" : "cancelado"}.` } : { ok: false, status: 404, mensaje: "Ese delegado ya no está abierto." };
  }
  return { ok: false, status: 400, mensaje: "Cuerpo no válido. Envía {\"pendiente_id\":\"...\",\"persona_id\":\"...\",\"fecha_limite\":\"AAAA-MM-DD\"} o {\"accion\":\"cerrar\",\"id\":\"...\",\"estado\":\"Completado\"}." };
}

const preguntaCrear = z.object({
  accion: z.literal("crear"),
  tema: texto(200),
  pregunta: texto(2000).optional(),
  area: z.string().trim().max(120).optional(),
  persona_id: uuid.nullable().optional(),
  es_critica: z.boolean().optional(),
});
const preguntaResponder = z.object({ accion: z.literal("responder"), id: uuid, respuesta: texto(4000) });

export async function escribirPregunta(userId: string, cuerpo: unknown): Promise<ResultadoEscritura> {
  const db = crearClienteAdmin();
  const crear = preguntaCrear.safeParse(cuerpo);
  if (crear.success) {
    const id = await crearPregunta(db, { userId, tema: crear.data.tema, pregunta: crear.data.pregunta ?? "", area: crear.data.area ?? "", personaId: crear.data.persona_id ?? null, esCritica: crear.data.es_critica ?? false });
    return { ok: true, id, detalle: "Pregunta creada." };
  }
  const responder = preguntaResponder.safeParse(cuerpo);
  if (responder.success) {
    if (!(await esDelUsuario(db, "preguntas", responder.data.id, userId))) return { ok: false, status: 404, mensaje: "No encontré esa pregunta." };
    const hecho = await responderPregunta(db, responder.data.id, responder.data.respuesta);
    return hecho ? { ok: true, id: responder.data.id, detalle: "Respuesta registrada." } : { ok: false, status: 404, mensaje: "Esa pregunta ya no está abierta." };
  }
  return { ok: false, status: 400, mensaje: "Cuerpo no válido. Envía {\"accion\":\"crear\",\"tema\":\"...\"} o {\"accion\":\"responder\",\"id\":\"...\",\"respuesta\":\"...\"}." };
}

const recordatorioCrear = z.object({
  accion: z.literal("crear"),
  persona_id: uuid,
  motivo: texto(300),
  fecha_objetivo: fecha,
  dias_anticipacion: z.union([z.literal(0), z.literal(1), z.literal(3)]).optional(),
  recurrencia: z.enum(["Unico", "Anual"]).optional(),
});
const recordatorioHecho = z.object({ accion: z.literal("hecho"), id: uuid });

export async function escribirRecordatorio(userId: string, cuerpo: unknown): Promise<ResultadoEscritura> {
  const db = crearClienteAdmin();
  const crear = recordatorioCrear.safeParse(cuerpo);
  if (crear.success) {
    // La persona también debe ser del usuario del token.
    const { data: persona } = await db.from("personas").select("id").eq("id", crear.data.persona_id).eq("user_id", userId).maybeSingle();
    if (!persona) return { ok: false, status: 404, mensaje: "No encontré esa persona." };
    const { data, error } = await db
      .from("recordatorios_persona")
      .insert({ user_id: userId, persona_id: crear.data.persona_id, motivo: crear.data.motivo, fecha_objetivo: crear.data.fecha_objetivo, dias_anticipacion: crear.data.dias_anticipacion ?? 0, recurrencia: crear.data.recurrencia ?? "Unico" })
      .select("id")
      .single();
    if (error || !data) return { ok: false, status: 400, mensaje: "No se pudo crear el recordatorio. Revisa los datos." };
    return { ok: true, id: data.id, detalle: "Recordatorio creado." };
  }
  const hecho = recordatorioHecho.safeParse(cuerpo);
  if (hecho.success) {
    if (!(await esDelUsuario(db, "recordatorios_persona", hecho.data.id, userId))) return { ok: false, status: 404, mensaje: "No encontré ese recordatorio." };
    const { data: ajustes } = await db.from("ajustes_usuario").select("zona_horaria").eq("user_id", userId).maybeSingle();
    const hoy = hoyEn(ajustes?.zona_horaria ?? "America/Bogota");
    try {
      const r = await marcarRecordatorioHecho(db, hecho.data.id, hoy);
      return { ok: true, id: hecho.data.id, detalle: r === "reprogramado" ? "Recordatorio reprogramado al año siguiente." : "Recordatorio marcado hecho." };
    } catch {
      return { ok: false, status: 404, mensaje: "Ese recordatorio ya no está pendiente." };
    }
  }
  return { ok: false, status: 400, mensaje: "Cuerpo no válido. Envía {\"accion\":\"crear\",\"persona_id\":\"...\",\"motivo\":\"...\",\"fecha_objetivo\":\"AAAA-MM-DD\"} o {\"accion\":\"hecho\",\"id\":\"...\"}." };
}
