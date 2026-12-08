import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comoServicio, comoUsuario, crearDb, crearUsuario } from "./harness";

interface Briefing {
  fecha: string;
  pendientes_criticos: Array<{
    id: string;
    titulo: string;
    fecha_limite: string | null;
    prioridad: string;
    persona: string | null;
    vencido: boolean | null;
  }>;
  delegados_alerta: Array<{
    id: string;
    tarea: string;
    responsable: string;
    fecha_limite: string;
    fecha_checkin: string | null;
    semaforo: string;
  }>;
  cumpleanos: Array<{
    persona_id: string;
    nombre: string;
    cargo: string | null;
    area: string | null;
    dias_faltantes: number;
    datos_clave: string[];
  }>;
  recordatorios: Array<{
    id: string;
    persona_id: string;
    persona: string;
    motivo: string;
    fecha_objetivo: string;
    recurrencia: string;
  }>;
  preguntas_criticas: Array<{
    id: string;
    tema: string;
    area: string | null;
    persona: string | null;
  }>;
  capturas_por_aprobar: number;
}

interface EquipoCascada {
  persona_id: string;
  nombre: string;
  cargo: string | null;
  area: string | null;
  profundidad: number;
  dias_cumpleanos: number | null;
  datos_clave: string[];
  preguntas: unknown[];
  pendientes: unknown[];
  delegados: Array<{
    id: string;
    tarea: string;
    semaforo: string;
  }>;
  recordatorios: unknown[];
  ultima_nota: string | null;
}

interface BriefingCascada {
  fecha: string;
  persona: {
    id: string;
    nombre: string;
    dias_cumpleanos: number | null;
  };
  temas_directos: {
    preguntas: unknown[];
    pendientes: unknown[];
    delegados: unknown[];
    recordatorios: unknown[];
    notas_recientes: unknown[];
  };
  equipo: EquipoCascada[];
}

interface ExtraPersona {
  apodos?: string;
  dia?: number | null;
  mes?: number | null;
  datos?: string[];
}

async function insertarPersona(
  db: PGlite,
  uid: string,
  nombre: string,
  jefeId: string | null,
  extra: ExtraPersona = {},
): Promise<string> {
  const [fila] = await comoUsuario<{ id: string }>(
    db,
    uid,
    `insert into public.personas (user_id, nombre, jefe_id, apodos_descriptores, cumpleanos_dia, cumpleanos_mes, datos_clave)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id`,
    [
      uid,
      nombre,
      jefeId,
      extra.apodos ?? "",
      extra.dia ?? null,
      extra.mes ?? null,
      extra.datos ?? [],
    ],
  );
  return fila.id;
}

async function hoyLocal(db: PGlite, uid: string): Promise<Date> {
  const [fila] = await comoUsuario<{ d: Date | string }>(
    db,
    uid,
    "select public.hoy_local() as d",
  );
  return new Date(fila.d);
}

describe("esquema SQL de Executive OS (PGlite)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await crearDb();
  }, 30_000);

  afterAll(async () => {
    if (db) {
      await db.close();
    }
  });

  describe("inicialización", () => {
    it("asegurar_inicializacion es idempotente", async () => {
      const uid = await crearUsuario(db);
      const [primera] = await comoUsuario<{ id: string }>(
        db,
        uid,
        "select public.asegurar_inicializacion('Papá') as id",
      );
      const [segunda] = await comoUsuario<{ id: string }>(
        db,
        uid,
        "select public.asegurar_inicializacion('Papá') as id",
      );

      expect(primera.id).toBeTruthy();
      expect(segunda.id).toBe(primera.id);
    });
  });

  describe("organigrama y restricciones de personas", () => {
    let u1: string;
    let u2: string;
    let jose: string;
    let maria: string;

    beforeAll(async () => {
      u1 = await crearUsuario(db);
      u2 = await crearUsuario(db);

      const [yoRow] = await comoUsuario<{ id: string }>(
        db,
        u1,
        "select public.asegurar_inicializacion('Papá') as id",
      );
      await comoUsuario(db, u2, "select public.asegurar_inicializacion()");

      jose = await insertarPersona(db, u1, "José Ramírez", yoRow.id);
      const sofia = await insertarPersona(db, u1, "Sofía Mendoza", jose);
      maria = await insertarPersona(db, u1, "María Gómez", sofia);
    });

    it("bloquea ciclos en el organigrama", async () => {
      await expect(
        comoUsuario(
          db,
          u1,
          "update public.personas set jefe_id = $1 where id = $2",
          [maria, jose],
        ),
      ).rejects.toThrow(/ciclo/);
    });

    it("bloquea auto-jefe", async () => {
      await expect(
        comoUsuario(
          db,
          u1,
          "update public.personas set jefe_id = $1 where id = $1",
          [jose],
        ),
      ).rejects.toThrow(/chk_personas_no_auto_jefe|ciclo/);
    });

    it("bloquea un jefe perteneciente a otro usuario", async () => {
      await expect(
        insertarPersona(db, u2, "Intruso", jose),
      ).rejects.toThrow(/no existe/);
    });

    it("rechaza un cumpleaños inválido (31/4)", async () => {
      await expect(
        insertarPersona(db, u1, "Cumple Inválido", null, { dia: 31, mes: 4 }),
      ).rejects.toThrow(/chk_personas_cumple_valido/);
    });

    it('rechaza un segundo nodo "yo"', async () => {
      await expect(
        comoUsuario(
          db,
          u1,
          "insert into public.personas (user_id, nombre, es_yo) values ($1, 'Otro yo', true)",
          [u1],
        ),
      ).rejects.toThrow(/uq_personas_un_yo/);
    });
  });

  describe("búsqueda de personas", () => {
    let u1: string;

    beforeAll(async () => {
      u1 = await crearUsuario(db);
      const [yoRow] = await comoUsuario<{ id: string }>(
        db,
        u1,
        "select public.asegurar_inicializacion('Papá') as id",
      );

      const jose = await insertarPersona(db, u1, "José Ramírez", yoRow.id, {
        apodos: "CFO, finanzas",
      });
      const sofia = await insertarPersona(db, u1, "Sofía Mendoza", jose);
      await insertarPersona(db, u1, "María Gómez", sofia, {
        apodos: "la señora del café, cafetería",
        datos: ["tiene 3 hijos", "vive lejos"],
      });
    });

    it("encuentra por descriptor sin acentos ('senora del cafe')", async () => {
      const filas = await comoUsuario<{ nombre: string }>(
        db,
        u1,
        "select nombre from public.buscar_personas('senora del cafe')",
      );

      expect(filas[0]?.nombre).toBe("María Gómez");
    });

    it("encuentra por nombre sin acentos ('jose')", async () => {
      const filas = await comoUsuario<{ nombre: string }>(
        db,
        u1,
        "select nombre from public.buscar_personas('jose')",
      );

      expect(filas[0]?.nombre).toBe("José Ramírez");
    });
  });

  describe("delegación y semáforo", () => {
    let u1: string;
    let u2: string;
    let jose: string;
    let pend: string;
    let hoyIso: string;

    beforeAll(async () => {
      u1 = await crearUsuario(db);
      u2 = await crearUsuario(db);

      const [yoRow] = await comoUsuario<{ id: string }>(
        db,
        u1,
        "select public.asegurar_inicializacion('Papá') as id",
      );
      await comoUsuario(db, u2, "select public.asegurar_inicializacion()");

      const hoy = await hoyLocal(db, u1);
      hoyIso = hoy.toISOString().slice(0, 10);

      jose = await insertarPersona(db, u1, "José Ramírez", yoRow.id);
      const maria = await insertarPersona(db, u1, "María Gómez", jose);

      const [pendRow] = await comoUsuario<{ id: string }>(
        db,
        u1,
        "insert into public.pendientes (user_id, titulo, fecha_limite) values ($1, 'Flujo de caja', $2::date - 1) returning id",
        [u1, hoyIso],
      );
      pend = pendRow.id;

      await comoUsuario(
        db,
        u1,
        "insert into public.delegados (user_id, tarea, persona_id, fecha_limite) values ($1, 'Informe tesorería', $2, $3::date - 1)",
        [u1, maria, hoyIso],
      );
    });

    it("delegar_pendiente marca el pendiente como Delegado y la segunda llamada falla", async () => {
      const [delRow] = await comoUsuario<{ id: string }>(
        db,
        u1,
        "select public.delegar_pendiente($1, $2, $3::date + 5, $3::date + 2) as id",
        [pend, jose, hoyIso],
      );
      expect(delRow.id).toBeTruthy();

      const [estadoRow] = await comoUsuario<{ estado: string }>(
        db,
        u1,
        "select estado from public.pendientes where id = $1",
        [pend],
      );
      expect(estadoRow.estado).toBe("Delegado");

      await expect(
        comoUsuario(
          db,
          u1,
          "select public.delegar_pendiente($1, $2, $3::date + 5)",
          [pend, jose, hoyIso],
        ),
      ).rejects.toThrow(/ya está/);
    });

    it("bloquea fecha_checkin mayor que fecha_limite", async () => {
      await expect(
        comoUsuario(
          db,
          u1,
          "insert into public.delegados (user_id, tarea, persona_id, fecha_limite, fecha_checkin) values ($1, 'x', $2, $3::date, $3::date + 1)",
          [u1, jose, hoyIso],
        ),
      ).rejects.toThrow(/chk_delegados_checkin/);
    });

    it("calcula semáforo Vencido (hoy - 1) y A tiempo (hoy + 5) respetando RLS", async () => {
      const sem = await comoUsuario<{ tarea: string; semaforo: string }>(
        db,
        u1,
        "select tarea, semaforo from public.delegados_con_semaforo order by tarea",
      );

      expect(
        sem.find((r) => r.tarea === "Informe tesorería")?.semaforo,
      ).toBe("Vencido");
      expect(sem.find((r) => r.tarea === "Flujo de caja")?.semaforo).toBe(
        "A tiempo",
      );

      const [semU2] = await comoUsuario<{ n: number }>(
        db,
        u2,
        "select count(*)::int as n from public.delegados_con_semaforo",
      );
      expect(semU2.n).toBe(0);
    });
  });

  describe("RLS, briefing diario y cascada", () => {
    let u1: string;
    let u2: string;
    let jose: string;

    beforeAll(async () => {
      u1 = await crearUsuario(db);
      u2 = await crearUsuario(db);

      const [yoRow] = await comoUsuario<{ id: string }>(
        db,
        u1,
        "select public.asegurar_inicializacion('Papá') as id",
      );
      await comoUsuario(db, u2, "select public.asegurar_inicializacion()");

      const hoy = await hoyLocal(db, u1);
      const hoyIso = hoy.toISOString().slice(0, 10);
      const mes = hoy.getUTCMonth() + 1;
      const dia = hoy.getUTCDate();

      jose = await insertarPersona(db, u1, "José Ramírez", yoRow.id, {
        apodos: "CFO, finanzas",
      });
      const sofia = await insertarPersona(db, u1, "Sofía Mendoza", jose, {
        dia,
        mes,
      });
      const maria = await insertarPersona(db, u1, "María Gómez", sofia, {
        apodos: "la señora del café, cafetería",
        datos: ["tiene 3 hijos", "vive lejos"],
      });

      await comoUsuario(
        db,
        u1,
        "insert into public.pendientes (user_id, titulo, prioridad, persona_id) values ($1, 'Revisar presupuesto', 'Alta', $2)",
        [u1, jose],
      );
      const [pendRow] = await comoUsuario<{ id: string }>(
        db,
        u1,
        "insert into public.pendientes (user_id, titulo, fecha_limite) values ($1, 'Flujo de caja', $2::date - 1) returning id",
        [u1, hoyIso],
      );
      await comoUsuario(
        db,
        u1,
        "select public.delegar_pendiente($1, $2, $3::date + 5, $3::date + 2)",
        [pendRow.id, jose, hoyIso],
      );
      await comoUsuario(
        db,
        u1,
        "insert into public.delegados (user_id, tarea, persona_id, fecha_limite) values ($1, 'Informe tesorería', $2, $3::date - 1)",
        [u1, maria, hoyIso],
      );
      await comoUsuario(
        db,
        u1,
        "insert into public.preguntas (user_id, tema, persona_id, es_critica) values ($1, '¿Cómo funciona la cartera?', $2, true)",
        [u1, jose],
      );
      await comoUsuario(
        db,
        u1,
        "insert into public.recordatorios_persona (user_id, persona_id, motivo, fecha_objetivo, dias_anticipacion) values ($1, $2, 'Preguntar por el viaje', $3::date + 1, 1)",
        [u1, sofia, hoyIso],
      );
    });

    it("RLS impide que U2 vea personas de U1, inserte como U1 o lea su briefing", async () => {
      const [vistos] = await comoUsuario<{ n: number }>(
        db,
        u2,
        "select count(*)::int as n from public.personas where user_id = $1",
        [u1],
      );
      expect(vistos.n).toBe(0);

      await expect(
        comoUsuario(
          db,
          u2,
          "insert into public.pendientes (user_id, titulo) values ($1, 'x')",
          [u1],
        ),
      ).rejects.toThrow(/row-level security/);

      const [briefingU2] = await comoUsuario<{ b: Briefing }>(
        db,
        u2,
        "select public.obtener_briefing($1) as b",
        [u1],
      );
      expect(briefingU2.b.pendientes_criticos).toEqual([]);
      expect(briefingU2.b.delegados_alerta).toEqual([]);
      expect(briefingU2.b.cumpleanos).toEqual([]);
      expect(briefingU2.b.recordatorios).toEqual([]);
      expect(briefingU2.b.preguntas_criticas).toEqual([]);
      expect(briefingU2.b.capturas_por_aprobar).toBe(0);
    });

    it("obtener_briefing devuelve alertas correctas y es igual como usuario y como servicio", async () => {
      const [comoUser] = await comoUsuario<{ b: Briefing }>(
        db,
        u1,
        "select public.obtener_briefing() as b",
      );
      const b = comoUser.b;

      expect(b.pendientes_criticos).toHaveLength(1);
      expect(b.delegados_alerta).toHaveLength(1);
      expect(b.delegados_alerta[0]?.semaforo).toBe("Vencido");
      expect(b.cumpleanos).toHaveLength(1);
      expect(b.cumpleanos[0]?.dias_faltantes).toBe(0);
      expect(b.recordatorios).toHaveLength(1);
      expect(b.preguntas_criticas).toHaveLength(1);

      const [comoSrv] = await comoServicio<{ b: Briefing }>(
        db,
        "select public.obtener_briefing($1) as b",
        [u1],
      );
      expect(comoSrv.b).toEqual(b);
    });

    it("obtener_briefing_cascada incluye N+1 completo, N+2 solo alertas sin datos_clave y null para otro usuario", async () => {
      const [cascadaRow] = await comoUsuario<{ c: BriefingCascada }>(
        db,
        u1,
        "select public.obtener_briefing_cascada($1) as c",
        [jose],
      );
      const c = cascadaRow.c;

      expect(c.temas_directos.preguntas).toHaveLength(1);
      expect(c.temas_directos.delegados).toHaveLength(1);
      expect(c.temas_directos.pendientes).toHaveLength(1);

      const eqSofia = c.equipo.find((e) => e.nombre === "Sofía Mendoza");
      const eqMaria = c.equipo.find((e) => e.nombre === "María Gómez");

      expect(eqSofia?.profundidad).toBe(1);
      expect(eqSofia?.recordatorios).toHaveLength(1);
      expect(eqSofia?.dias_cumpleanos).toBe(0);

      expect(eqMaria?.profundidad).toBe(2);
      expect(eqMaria?.datos_clave).toEqual([]);
      expect(eqMaria?.delegados).toHaveLength(1);
      expect(eqMaria?.delegados[0]?.semaforo).toBe("Vencido");

      const [cascadaU2] = await comoUsuario<{ c: BriefingCascada | null }>(
        db,
        u2,
        "select public.obtener_briefing_cascada($1) as c",
        [jose],
      );
      expect(cascadaU2.c).toBeNull();
    });
  });

  describe("usuario sin ajustes_usuario", () => {
    it("obtener_briefing() devuelve listas vacías y capturas_por_aprobar = 0 sin error", async () => {
      const uid = await crearUsuario(db);

      const [ajustes] = await comoUsuario<{ n: number }>(
        db,
        uid,
        "select count(*)::int as n from public.ajustes_usuario where user_id = $1",
        [uid],
      );
      expect(ajustes.n).toBe(0);

      const [fila] = await comoUsuario<{ b: Briefing }>(
        db,
        uid,
        "select public.obtener_briefing() as b",
      );
      const b = fila.b;

      expect(b.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(b.pendientes_criticos).toEqual([]);
      expect(b.delegados_alerta).toEqual([]);
      expect(b.cumpleanos).toEqual([]);
      expect(b.recordatorios).toEqual([]);
      expect(b.preguntas_criticas).toEqual([]);
      expect(b.capturas_por_aprobar).toBe(0);
    });
  });

  describe("dias_hasta_cumpleanos", () => {
    it("calcula 29 de febrero en año no bisiesto, bisiesto y cruce de año", async () => {
      const calcular = async (
        mes: number,
        dia: number,
        fecha: string,
      ): Promise<number> => {
        const [fila] = await comoServicio<{ n: number }>(
          db,
          "select public.dias_hasta_cumpleanos($1, $2, $3::date) as n",
          [mes, dia, fecha],
        );
        return fila.n;
      };

      expect(await calcular(2, 29, "2027-02-01")).toBe(27);
      expect(await calcular(2, 29, "2028-02-01")).toBe(28);
      expect(await calcular(1, 2, "2026-12-31")).toBe(2);
    });
  });

  describe("agentes y permisos de anon", () => {
    it("valida agent_tokens, restringe escritura de agent_access_log al servidor y bloquea anon", async () => {
      const uid = await crearUsuario(db);

      await comoUsuario(
        db,
        uid,
        "insert into public.agent_tokens (user_id, nombre, permiso, token_hash, prefijo) values ($1, 'Instinct', 'capture:write', repeat('a', 64), 'eos_capture_aaaa')",
        [uid],
      );

      await expect(
        comoUsuario(
          db,
          uid,
          "insert into public.agent_tokens (user_id, nombre, permiso, token_hash, prefijo) values ($1, 'x', 'briefing:read', 'nope', 'p')",
          [uid],
        ),
      ).rejects.toThrow(/check/);

      // La inserción legada (solo permiso) recibe ese alcance; un alcance fuera del catálogo se rechaza.
      const [legado] = await comoUsuario<{ alcances: string[] }>(
        db,
        uid,
        "select alcances from public.agent_tokens where nombre = 'Instinct'",
      );
      expect(legado.alcances).toEqual(["capture:write"]);
      await expect(
        comoUsuario(
          db,
          uid,
          "insert into public.agent_tokens (user_id, nombre, permiso, alcances, token_hash, prefijo) values ($1, 'x', 'briefing:read', array['admin:all'], repeat('b', 64), 'p')",
          [uid],
        ),
      ).rejects.toThrow(/check/);

      await comoServicio(
        db,
        "insert into public.agent_access_log (user_id, ruta, metodo, estado_http, resultado) values ($1, '/api/agent/capture', 'POST', 202, 'ok')",
        [uid],
      );

      await expect(
        comoUsuario(
          db,
          uid,
          "insert into public.agent_access_log (user_id, ruta, metodo, estado_http, resultado) values ($1, 'x', 'GET', 200, 'ok')",
          [uid],
        ),
      ).rejects.toThrow(/row-level security|permission/);

      const [logs] = await comoUsuario<{ n: number }>(
        db,
        uid,
        "select count(*)::int as n from public.agent_access_log",
      );
      expect(logs.n).toBe(1);

      const leerComoAnon = async () => {
        await db.exec("set role anon;");
        try {
          await db.query("select * from public.personas");
        } finally {
          await db.exec("reset role;");
        }
      };

      await expect(leerComoAnon()).rejects.toThrow(/permission denied/);
    });
  });
});
