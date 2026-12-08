import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { comoServicio, comoUsuario, crearDb, crearUsuario } from "./harness";

type Json = Record<string, unknown>;
type Resultado = { aplicadas: number; conflictos: { indice: number; motivo: string; accion: Json }[] };

describe("aplicar_captura (PGlite)", () => {
  let db: PGlite;
  let uid: string;
  let otro: string;

  const servicio = <T = Json>(sql: string, params: unknown[] = []) => comoServicio<T>(db, sql, params);
  const uno = async <T = Json>(sql: string, params: unknown[] = []) => (await servicio<T>(sql, params))[0];

  const persona = async (dueno: string, nombre: string, jefe: string | null = null) =>
    (
      await db.query<{ id: string }>(
        "insert into public.personas (user_id, nombre, jefe_id) values ($1, $2, $3) returning id",
        [dueno, nombre, jefe],
      )
    ).rows[0].id;
  const captura = async (dueno = uid, estado = "pendiente_aprobacion") =>
    (
      await db.query<{ id: string }>(
        "insert into public.capturas (user_id, texto_original, estado, propuesta_json) values ($1, 'texto', $2, $3) returning id",
        [dueno, estado, JSON.stringify({ acciones: [], resumen: "r", descartadas: [] })],
      )
    ).rows[0].id;
  const delegado = async (dueno: string, personaId: string) =>
    (
      await db.query<{ id: string }>(
        "insert into public.delegados (user_id, tarea, persona_id, fecha_limite) values ($1, 'Entregar flujo de caja', $2, '2026-12-20') returning id",
        [dueno, personaId],
      )
    ).rows[0].id;
  const pendiente = async (dueno: string, titulo = "Revisar contrato") =>
    (await db.query<{ id: string }>("insert into public.pendientes (user_id, titulo) values ($1, $2) returning id", [dueno, titulo]))
      .rows[0].id;
  const pregunta = async (dueno: string) =>
    (await db.query<{ id: string }>("insert into public.preguntas (user_id, tema, pregunta) values ($1, 'Cartera', 'Como funciona?') returning id", [dueno]))
      .rows[0].id;
  const version = async (tabla: string, id: string) =>
    (await uno<{ v: string }>(`select updated_at::text as v from public.${tabla} where id = $1`, [id])).v;

  const aplicar = async (capturaId: string, acciones: unknown[], como = uid) =>
    (
      await comoUsuario<{ r: Resultado }>(db, como, "select public.aplicar_captura($1, $2::jsonb) as r", [
        capturaId,
        JSON.stringify(acciones),
      ])
    )[0].r;

  beforeAll(async () => {
    db = await crearDb();
    uid = await crearUsuario(db);
    otro = await crearUsuario(db);
  }, 60_000);

  it("crea persona nueva, delegado para ella y pregunta; el delegado apunta a la persona nueva con captura_id", async () => {
    const c = await captura();
    const r = await aplicar(c, [
      { tipo: "delegado", persona: { nueva_ref: "p1" }, tarea: "Entregar el flujo de caja", fecha_limite: "2026-12-11", fecha_checkin: null },
      { tipo: "persona_nueva", ref: "p1", nombre: "José Prieto", cargo: "Tesorero", area: "Finanzas", categoria: "Interno", apodos_descriptores: "el de tesorería", datos_clave: ["juega tenis"] },
      { tipo: "pregunta", persona: null, pregunta: "¿Cómo funciona la cartera?", tema: "Cartera", area: "Finanzas", es_critica: false },
    ]);
    expect(r.aplicadas).toBe(3);
    expect(r.conflictos).toEqual([]);
    const p = await uno<{ id: string; cargo: string; datos_clave: string[] }>(
      "select id, cargo, datos_clave from public.personas where user_id = $1 and nombre = 'José Prieto'",
      [uid],
    );
    expect(p.datos_clave).toEqual(["juega tenis"]);
    const d = await uno<{ persona_id: string; captura_id: string }>("select persona_id, captura_id from public.delegados where captura_id = $1", [c]);
    expect(d).toEqual({ persona_id: p.id, captura_id: c });
    const q = await uno<{ captura_id: string; tema: string }>("select captura_id, tema from public.preguntas where captura_id = $1", [c]);
    expect(q.tema).toBe("Cartera");
    const cap = await uno<{ estado: string; aplicados_json: Json[] }>("select estado, aplicados_json from public.capturas where id = $1", [c]);
    expect(cap.estado).toBe("aplicada");
    expect(cap.aplicados_json.map((a) => a.tabla).sort()).toEqual(["delegados", "personas", "preguntas"]);
  });

  it("nota con fecha en la zona del usuario y recordatorio con anticipación válida", async () => {
    const p = await persona(uid, "Sofía Lara");
    const c = await captura();
    await aplicar(c, [
      { tipo: "nota_persona", persona: { id: p }, nota: "Su hija se gradúa", tipo_nota: "Personal" },
      { tipo: "recordatorio", persona: { id: p }, motivo: "Cumpleaños", fecha_objetivo: "2027-05-03", dias_anticipacion: 5, recurrencia: "Anual" },
    ]);
    expect((await uno("select count(*)::int as n from public.notas_persona where captura_id = $1", [c])).n).toBe(1);
    expect((await uno<{ d: number }>("select dias_anticipacion as d from public.recordatorios_persona where captura_id = $1", [c])).d).toBe(3);
  });

  it("cerrar_item sobre un delegado lo completa y guarda antes.estado = Abierto", async () => {
    const p = await persona(uid, "Ana");
    const d = await delegado(uid, p);
    const c = await captura();
    const r = await aplicar(c, [
      { tipo: "cerrar_item", ref: { tabla: "delegados", id: d, updated_at: await version("delegados", d) }, nota: "Entregado" },
    ]);
    expect(r.aplicadas).toBe(1);
    const fila = await uno<{ estado: string; completado_at: string | null; notas_seguimiento: string }>(
      "select estado, completado_at, notas_seguimiento from public.delegados where id = $1",
      [d],
    );
    expect(fila.estado).toBe("Completado");
    expect(fila.completado_at).not.toBeNull();
    expect(fila.notas_seguimiento).toBe("Entregado");
    const cap = await uno<{ aplicados_json: { tipo: string; tabla: string; id: string; antes: Json; despues: Json }[] }>(
      "select aplicados_json from public.capturas where id = $1",
      [c],
    );
    expect(cap.aplicados_json[0]).toMatchObject({ tipo: "cerrar_item", tabla: "delegados", id: d });
    expect(cap.aplicados_json[0].antes.estado).toBe("Abierto");
    expect(cap.aplicados_json[0].despues.estado).toBe("Completado");
    expect(cap.aplicados_json[0].antes).not.toHaveProperty("tarea");
  });

  it("responder_pregunta deja Respondida y la respuesta guardada", async () => {
    const q = await pregunta(uid);
    const c = await captura();
    await aplicar(c, [
      { tipo: "responder_pregunta", ref: { tabla: "preguntas", id: q, updated_at: await version("preguntas", q) }, respuesta: "Se factura a 30 días" },
    ]);
    const fila = await uno<{ estado: string; respuesta: string; respondida_at: string | null }>(
      "select estado, respuesta, respondida_at from public.preguntas where id = $1",
      [q],
    );
    expect(fila.estado).toBe("Respondida");
    expect(fila.respuesta).toBe("Se factura a 30 días");
    expect(fila.respondida_at).not.toBeNull();
  });

  it("actualizar_persona cambia cargo y datos_clave, guardando solo las columnas cambiadas", async () => {
    const p = await persona(uid, "Laura Gil");
    await db.query("update public.personas set datos_clave = array['lee mucho', 'corre'] where id = $1", [p]);
    const c = await captura();
    await aplicar(c, [
      {
        tipo: "actualizar_persona",
        ref: { tabla: "personas", id: p, updated_at: await version("personas", p) },
        cambios: { cargo: "Directora" },
        datos_clave_agregar: ["juega tenis"],
        datos_clave_quitar: ["CORRE"],
      },
    ]);
    const fila = await uno<{ cargo: string; datos_clave: string[] }>("select cargo, datos_clave from public.personas where id = $1", [p]);
    expect(fila.cargo).toBe("Directora");
    expect(fila.datos_clave).toEqual(["lee mucho", "juega tenis"]);
    const cap = await uno<{ aplicados_json: { antes: Json; despues: Json }[] }>("select aplicados_json from public.capturas where id = $1", [c]);
    expect(Object.keys(cap.aplicados_json[0].antes).sort()).toEqual(["cargo", "datos_clave"]);
    expect(cap.aplicados_json[0].despues.cargo).toBe("Directora");
  });

  it("actualizar_persona con jefe_id que crea un ciclo hace rollback de toda la captura", async () => {
    const a = await persona(uid, "Jefa Ciclo");
    const b = await persona(uid, "Subordinado Ciclo", a);
    const c = await captura();
    await expect(
      aplicar(c, [
        { tipo: "persona_nueva", ref: "n1", nombre: "Fantasma Rollback", cargo: "", area: "", categoria: "Interno", apodos_descriptores: "", datos_clave: [] },
        { tipo: "actualizar_persona", ref: { tabla: "personas", id: a, updated_at: await version("personas", a) }, cambios: { jefe_id: b } },
      ]),
    ).rejects.toThrow(/ciclo/);
    expect((await uno("select count(*)::int as n from public.personas where nombre = 'Fantasma Rollback'")).n).toBe(0);
    const cap = await uno<{ estado: string; aplicados_json: unknown[] }>("select estado, aplicados_json from public.capturas where id = $1", [c]);
    expect(cap.estado).toBe("pendiente_aprobacion");
    expect(cap.aplicados_json).toEqual([]);
  });

  it("updated_at desactualizado: la acción va a conflictos, las demás se aplican y la captura sigue pendiente", async () => {
    const pen = await pendiente(uid, "Pendiente con conflicto");
    // El reloj de PGlite puede repetir el instante entre dos sentencias: se simula la versión vieja.
    const vieja = "2020-01-01T00:00:00+00:00";
    await db.query("update public.pendientes set prioridad = 'Alta' where id = $1", [pen]);
    const c = await captura();
    const r = await aplicar(c, [
      { tipo: "actualizar_item", ref: { tabla: "pendientes", id: pen, updated_at: vieja }, cambios: { prioridad: "Baja" } },
      { tipo: "pendiente", persona: null, titulo: "Pendiente nuevo del lote", notas: "", prioridad: "Media", fecha_limite: null },
    ]);
    expect(r.aplicadas).toBe(1);
    expect(r.conflictos).toHaveLength(1);
    expect(r.conflictos[0]).toMatchObject({ indice: 0, motivo: "Cambió desde la propuesta." });
    expect((await uno<{ prioridad: string }>("select prioridad from public.pendientes where id = $1", [pen])).prioridad).toBe("Alta");
    expect((await uno("select count(*)::int as n from public.pendientes where captura_id = $1", [c])).n).toBe(1);
    const cap = await uno<{ estado: string; propuesta_json: { acciones: { tipo: string; conflicto: string }[] } }>(
      "select estado, propuesta_json from public.capturas where id = $1",
      [c],
    );
    expect(cap.estado).toBe("pendiente_aprobacion");
    expect(cap.propuesta_json.acciones).toHaveLength(1);
    expect(cap.propuesta_json.acciones[0]).toMatchObject({ tipo: "actualizar_item", conflicto: "Cambió desde la propuesta." });
  });

  it("un ítem ya cerrado va a conflictos aunque el updated_at coincida", async () => {
    const p = await persona(uid, "Cerrado Ya");
    const d = await delegado(uid, p);
    await db.query("update public.delegados set estado = 'Cancelado' where id = $1", [d]);
    const c = await captura();
    const r = await aplicar(c, [{ tipo: "cerrar_item", ref: { tabla: "delegados", id: d, updated_at: await version("delegados", d) } }]);
    expect(r.aplicadas).toBe(0);
    expect(r.conflictos[0].motivo).toBe("Ya no está abierto.");
    expect((await uno<{ estado: string }>("select estado from public.delegados where id = $1", [d])).estado).toBe("Cancelado");
  });

  it("un conflicto con persona nueva conserva la persona creada en la acción pendiente", async () => {
    const pen = await pendiente(uid, "Pendiente viejo");
    const vieja = "2020-01-01T00:00:00+00:00";
    await db.query("update public.pendientes set notas = 'x' where id = $1", [pen]);
    const c = await captura();
    await aplicar(c, [
      { tipo: "persona_nueva", ref: "n1", nombre: "Persona Conservada", cargo: "", area: "", categoria: "Interno", apodos_descriptores: "", datos_clave: [] },
      { tipo: "actualizar_item", ref: { tabla: "pendientes", id: pen, updated_at: vieja }, cambios: { persona_id: null } },
      { tipo: "nota_persona", persona: { nueva_ref: "n1" }, nota: "ok", tipo_nota: "Nota_Rapida" },
    ]);
    const nueva = await uno<{ id: string }>("select id from public.personas where nombre = 'Persona Conservada'");
    expect(nueva.id).toBeTruthy();
    expect((await uno("select count(*)::int as n from public.notas_persona where persona_id = $1", [nueva.id])).n).toBe(1);
    const cap = await uno<{ propuesta_json: { acciones: { tipo: string; persona?: unknown }[] } }>(
      "select propuesta_json from public.capturas where id = $1",
      [c],
    );
    expect(cap.propuesta_json.acciones.map((a) => a.tipo)).toEqual(["actualizar_item"]);
  });

  describe("Review Focus 4: refs de otro usuario", () => {
    it("cerrar, actualizar y responder sobre filas de otro usuario terminan en conflicto y no escriben", async () => {
      const pOtro = await persona(otro, "Ajena");
      const dOtro = await delegado(otro, pOtro);
      const penOtro = await pendiente(otro, "Ajeno");
      const qOtro = await pregunta(otro);
      const c = await captura();
      const r = await aplicar(c, [
        { tipo: "cerrar_item", ref: { tabla: "delegados", id: dOtro, updated_at: await version("delegados", dOtro) } },
        { tipo: "actualizar_item", ref: { tabla: "pendientes", id: penOtro, updated_at: await version("pendientes", penOtro) }, cambios: { prioridad: "Alta" } },
        { tipo: "responder_pregunta", ref: { tabla: "preguntas", id: qOtro, updated_at: await version("preguntas", qOtro) }, respuesta: "no" },
        { tipo: "actualizar_persona", ref: { tabla: "personas", id: pOtro, updated_at: await version("personas", pOtro) }, cambios: { cargo: "Hackeado" } },
      ]);
      expect(r.aplicadas).toBe(0);
      expect(r.conflictos).toHaveLength(4);
      expect((await uno<{ estado: string }>("select estado from public.delegados where id = $1", [dOtro])).estado).toBe("Abierto");
      expect((await uno<{ prioridad: string }>("select prioridad from public.pendientes where id = $1", [penOtro])).prioridad).toBe("Media");
      expect((await uno<{ estado: string }>("select estado from public.preguntas where id = $1", [qOtro])).estado).toBe("Abierta");
      expect((await uno<{ cargo: string }>("select cargo from public.personas where id = $1", [pOtro])).cargo).toBe("");
    });

    it("crear un delegado o nota para una persona de otro usuario es conflicto, no escritura", async () => {
      const pOtro = await persona(otro, "Ajena 2");
      const c = await captura();
      const r = await aplicar(c, [
        { tipo: "delegado", persona: { id: pOtro }, tarea: "Tarea", fecha_limite: "2026-12-20", fecha_checkin: null },
        { tipo: "nota_persona", persona: { id: pOtro }, nota: "nota", tipo_nota: "Nota_Rapida" },
      ]);
      expect(r.conflictos).toHaveLength(2);
      expect((await uno("select count(*)::int as n from public.delegados where persona_id = $1", [pOtro])).n).toBe(0);
      expect((await uno("select count(*)::int as n from public.notas_persona where persona_id = $1", [pOtro])).n).toBe(0);
    });

    it("cambiar persona_id o jefe_id a una persona de otro usuario es conflicto", async () => {
      const pOtro = await persona(otro, "Ajena 3");
      const mia = await persona(uid, "Mia");
      const pen = await pendiente(uid, "Mio");
      const c = await captura();
      const r = await aplicar(c, [
        { tipo: "actualizar_item", ref: { tabla: "pendientes", id: pen, updated_at: await version("pendientes", pen) }, cambios: { persona_id: pOtro } },
        { tipo: "actualizar_persona", ref: { tabla: "personas", id: mia, updated_at: await version("personas", mia) }, cambios: { jefe_id: pOtro } },
      ]);
      expect(r.conflictos).toHaveLength(2);
      expect((await uno<{ persona_id: string | null }>("select persona_id from public.pendientes where id = $1", [pen])).persona_id).toBeNull();
    });

    it("aprobar la captura de otro usuario falla", async () => {
      const cOtro = await captura(otro);
      await expect(aplicar(cOtro, [{ tipo: "pregunta", persona: null, pregunta: "x", tema: "x", area: "", es_critica: false }])).rejects.toThrow(/no existe/);
      expect((await uno<{ estado: string }>("select estado from public.capturas where id = $1", [cOtro])).estado).toBe("pendiente_aprobacion");
    });
  });

  it("aprobar una captura ya aplicada falla con 'ya fue aplicada'", async () => {
    const c = await captura();
    const accion = { tipo: "pendiente", persona: null, titulo: "Una sola vez", notas: "", prioridad: "Media", fecha_limite: null };
    await aplicar(c, [accion]);
    await expect(aplicar(c, [accion])).rejects.toThrow(/ya fue aplicada/);
    expect((await uno("select count(*)::int as n from public.pendientes where captura_id = $1", [c])).n).toBe(1);
  });

  it("rechaza una captura que no está pendiente de aprobación y un arreglo vacío", async () => {
    const proc = await captura(uid, "procesando");
    await expect(aplicar(proc, [{ tipo: "pendiente", persona: null, titulo: "x", notas: "", prioridad: "Media", fecha_limite: null }])).rejects.toThrow(
      /no está pendiente/,
    );
    const c = await captura();
    await expect(aplicar(c, [])).rejects.toThrow(/Sin acciones/);
  });

  it("una tabla fuera de la lista permitida para el tipo se rechaza", async () => {
    const q = await pregunta(uid);
    const c = await captura();
    await expect(
      aplicar(c, [{ tipo: "cerrar_item", ref: { tabla: "preguntas", id: q, updated_at: await version("preguntas", q) } }]),
    ).rejects.toThrow(/no válida/);
  });
});
