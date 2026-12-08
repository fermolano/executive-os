"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verificarAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { hoyEn } from "@/lib/fechas";
import { buscarPersonas, CATEGORIAS } from "@/lib/services/personas";
import { marcarRecordatorioHecho } from "@/lib/services/recordatorios";

export type ResultadoAccion = { ok: true } | { ok: false; error: string };
export type ResultadoCrear = { ok: true; id: string } | { ok: false; error: string };
export type ResultadoBusqueda = { ok: true; ids: string[] } | { ok: false; error: string };

const NO_AUTORIZADO = "Tu sesión no está verificada. Vuelve a iniciar sesión.";
const ERROR_GENERICO = "No se pudo guardar. Inténtalo de nuevo.";

function refrescar(personaId?: string) {
  revalidatePath("/personas");
  if (personaId) revalidatePath(`/personas/${personaId}`);
  revalidatePath("/", "layout"); // contadores del shell
}

function mensajeDb(error: { code?: string; message?: string }): string {
  if (error.code === "23514" && /ciclo/i.test(error.message ?? "")) {
    return "Ese jefe crearía un ciclo en el organigrama.";
  }
  if (error.code === "23503") return "El jefe indicado no existe.";
  return ERROR_GENERICO;
}

const DIAS_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const uuid = z.uuid("Datos no válidos");
const textoCorto = (max: number) => z.string().trim().max(max, "Texto demasiado largo");
const entero = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));

const persona = z
  .object({
    nombre: z.string().trim().min(1, "Escribe el nombre").max(120, "El nombre es demasiado largo"),
    apodos_descriptores: textoCorto(300),
    categoria: z.enum(CATEGORIAS),
    cargo: textoCorto(120),
    area: textoCorto(120),
    empresa_externa: textoCorto(120),
    jefe_id: z.union([uuid, z.null()]),
    email: z.union([z.literal(""), z.email("Correo no válido")]),
    telefono: textoCorto(40),
    cumpleanos_dia: z.preprocess(entero, z.number().int().min(1).max(31).nullable()),
    cumpleanos_mes: z.preprocess(entero, z.number().int().min(1).max(12).nullable()),
    cumpleanos_ano: z.preprocess(entero, z.number().int().min(1900).max(2100).nullable()),
    resumen_personal: textoCorto(2000),
    datos_clave: z.array(textoCorto(80)).max(30, "Demasiados datos clave"),
  })
  .superRefine((p, ctx) => {
    if ((p.cumpleanos_dia === null) !== (p.cumpleanos_mes === null)) {
      ctx.addIssue({ code: "custom", message: "Indica día y mes del cumpleaños" });
    } else if (p.cumpleanos_dia !== null && p.cumpleanos_mes !== null && p.cumpleanos_dia > DIAS_MES[p.cumpleanos_mes - 1]) {
      ctx.addIssue({ code: "custom", message: "El día no existe en ese mes" });
    }
  });

export type EntradaPersona = z.input<typeof persona>;

function filaPersona(p: z.output<typeof persona>) {
  return {
    nombre: p.nombre,
    apodos_descriptores: p.apodos_descriptores,
    categoria: p.categoria,
    cargo: p.cargo,
    area: p.area,
    empresa_externa: p.empresa_externa,
    jefe_id: p.jefe_id,
    email: p.email || null,
    telefono: p.telefono || null,
    cumpleanos_dia: p.cumpleanos_dia,
    cumpleanos_mes: p.cumpleanos_mes,
    cumpleanos_ano: p.cumpleanos_ano,
    resumen_personal: p.resumen_personal,
    datos_clave: p.datos_clave.filter(Boolean),
  };
}

export async function buscarPersonasAccion(texto: string): Promise<ResultadoBusqueda> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (typeof texto !== "string" || texto.length > 200) return { ok: false, error: "Datos no válidos" };
  try {
    const db = await crearClienteServidor();
    return { ok: true, ids: await buscarPersonas(db, texto) };
  } catch {
    return { ok: false, error: "No se pudo buscar." };
  }
}

export async function crearPersona(entrada: EntradaPersona): Promise<ResultadoCrear> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const p = persona.safeParse(entrada);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };

  const db = await crearClienteServidor();
  const { data, error } = await db
    .from("personas")
    .insert({ ...filaPersona(p.data), user_id: sesion.user.id })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: error ? mensajeDb(error) : ERROR_GENERICO };
  refrescar(data.id);
  return { ok: true, id: data.id };
}

export async function actualizarPersona(id: string, entrada: EntradaPersona): Promise<ResultadoAccion> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const p = persona.safeParse(entrada);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  if (p.data.jefe_id === id) return { ok: false, error: "Una persona no puede ser su propio jefe." };

  const db = await crearClienteServidor();
  const { data, error } = await db
    .from("personas")
    .update(filaPersona(p.data))
    .eq("id", id)
    .eq("es_yo", false)
    .select("id");
  if (error) return { ok: false, error: mensajeDb(error) };
  if (!data || data.length === 0) return { ok: false, error: "No se encontró a la persona." };
  refrescar(id);
  return { ok: true };
}

// No se borra: solo se marca activo = false (o se reactiva).
export async function cambiarActivo(id: string, activo: boolean): Promise<ResultadoAccion> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!uuid.safeParse(id).success || typeof activo !== "boolean") return { ok: false, error: "Datos no válidos" };

  const db = await crearClienteServidor();
  const { data, error } = await db.from("personas").update({ activo }).eq("id", id).eq("es_yo", false).select("id");
  if (error) return { ok: false, error: ERROR_GENERICO };
  if (!data || data.length === 0) return { ok: false, error: "No se encontró a la persona." };
  refrescar(id);
  return { ok: true };
}

async function hoyDelUsuario(userId: string): Promise<string> {
  const db = await crearClienteServidor();
  const { data } = await db.from("ajustes_usuario").select("zona_horaria").eq("user_id", userId).maybeSingle();
  return hoyEn(data?.zona_horaria ?? "America/Bogota");
}

const nota = z.object({
  persona_id: uuid,
  tipo: z.enum(["Personal", "Reunion_1a1", "Nota_Rapida"]),
  nota: z.string().trim().min(1, "Escribe la nota").max(2000, "La nota es demasiado larga"),
});

export async function agregarNota(entrada: z.input<typeof nota>): Promise<ResultadoAccion> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const n = nota.safeParse(entrada);
  if (!n.success) return { ok: false, error: n.error.issues[0]?.message ?? "Datos no válidos" };

  const db = await crearClienteServidor();
  const { error } = await db.from("notas_persona").insert({
    user_id: sesion.user.id,
    persona_id: n.data.persona_id,
    tipo: n.data.tipo,
    nota: n.data.nota,
    fecha: await hoyDelUsuario(sesion.user.id),
  });
  if (error) return { ok: false, error: ERROR_GENERICO };
  refrescar(n.data.persona_id);
  return { ok: true };
}

const recordatorio = z.object({
  persona_id: uuid,
  motivo: z.string().trim().min(1, "Escribe el motivo").max(300, "El motivo es demasiado largo"),
  fecha_objetivo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida"),
  dias_anticipacion: z.union([z.literal(0), z.literal(1), z.literal(3)]),
  recurrencia: z.enum(["Unico", "Anual"]),
});

export async function crearRecordatorio(entrada: z.input<typeof recordatorio>): Promise<ResultadoAccion> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  const r = recordatorio.safeParse(entrada);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Datos no válidos" };

  const db = await crearClienteServidor();
  const { error } = await db.from("recordatorios_persona").insert({ ...r.data, user_id: sesion.user.id });
  if (error) return { ok: false, error: ERROR_GENERICO };
  refrescar(r.data.persona_id);
  return { ok: true };
}

export async function marcarHecho(id: string, personaId?: string): Promise<ResultadoAccion & { reprogramado?: boolean }> {
  const sesion = await verificarAal2();
  if (!sesion.ok) return { ok: false, error: NO_AUTORIZADO };
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };

  try {
    const db = await crearClienteServidor();
    const r = await marcarRecordatorioHecho(db, id, await hoyDelUsuario(sesion.user.id));
    refrescar(personaId && uuid.safeParse(personaId).success ? personaId : undefined);
    return { ok: true, reprogramado: r === "reprogramado" };
  } catch {
    return { ok: false, error: "No se pudo completar el recordatorio." };
  }
}
