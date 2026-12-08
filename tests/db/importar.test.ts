import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comoUsuario, crearDb, crearUsuario } from "./harness";

type Entrada = Record<string, unknown>;

function persona(clave: string, nombre: string, jefe_tipo: string, jefe_ref: string | null, extra: Entrada = {}): Entrada {
  return {
    clave,
    id: null,
    nombre,
    cargo: "",
    area: "",
    categoria: "",
    apodos_descriptores: "",
    email: "",
    telefono: "",
    cumpleanos_dia: null,
    cumpleanos_mes: null,
    datos_clave: [],
    jefe_tipo,
    jefe_ref,
    ...extra,
  };
}

describe("importar_personas (PGlite)", () => {
  let db: PGlite;
  let uid: string;
  let yo: string;

  beforeAll(async () => {
    db = await crearDb();
    uid = await crearUsuario(db);
    const r = await db.query<{ id: string }>(
      "insert into public.personas (user_id, nombre, es_yo) values ($1, 'Yo', true) returning id",
      [uid],
    );
    yo = r.rows[0].id;
  }, 60_000);
  afterAll(async () => {
    await db.close();
  });

  const aplicar = (plan: unknown, usuario = uid, aal: "aal1" | "aal2" = "aal2") =>
    comoUsuario<{ r: { creadas: number; actualizadas: number } }>(
      db,
      usuario,
      "select public.importar_personas($1::jsonb) as r",
      [JSON.stringify(plan)],
      aal,
    );
  const contar = async () =>
    Number((await db.query<{ n: string }>("select count(*) as n from public.personas where user_id = $1", [uid])).rows[0].n);
  const jefeDe = async (nombre: string) =>
    (await db.query<{ jefe_id: string | null }>("select jefe_id from public.personas where nombre = $1 and user_id = $2", [nombre, uid]))
      .rows[0].jefe_id;
  const idDe = async (nombre: string) =>
    (await db.query<{ id: string }>("select id from public.personas where nombre = $1 and user_id = $2", [nombre, uid])).rows[0].id;

  it("crea 3 personas encadenadas con jefe_id correctos", async () => {
    const plan = {
      personas: [
        persona("c3", "Carla", "clave", "c2"),
        persona("c2", "Bruno", "clave", "c1"),
        persona("c1", "Alma", "yo", null, { cargo: "Directora", datos_clave: ["x", "y"], cumpleanos_dia: 9, cumpleanos_mes: 12 }),
      ],
    };
    const [{ r }] = await aplicar(plan);
    expect(r).toEqual({ creadas: 3, actualizadas: 0 });
    expect(await jefeDe("Alma")).toBe(yo);
    expect(await jefeDe("Bruno")).toBe(await idDe("Alma"));
    expect(await jefeDe("Carla")).toBe(await idDe("Bruno"));
    const alma = (await db.query<{ cargo: string; datos_clave: string[]; categoria: string }>(
      "select cargo, datos_clave, categoria from public.personas where nombre = 'Alma'",
    )).rows[0];
    expect(alma).toEqual({ cargo: "Directora", datos_clave: ["x", "y"], categoria: "Interno" });
  });

  it("una segunda importación actualiza sin duplicar y respeta campos vacíos", async () => {
    const antes = await contar();
    const id = await idDe("Alma");
    const [{ r }] = await aplicar({
      personas: [persona("k", "Alma", "ninguno", null, { id, area: "Dirección" })],
    });
    expect(r).toEqual({ creadas: 0, actualizadas: 1 });
    expect(await contar()).toBe(antes);
    const alma = (await db.query<{ cargo: string; area: string; jefe_id: string | null }>(
      "select cargo, area, jefe_id from public.personas where id = $1",
      [id],
    )).rows[0];
    expect(alma).toEqual({ cargo: "Directora", area: "Dirección", jefe_id: null });
  });

  it("un ciclo hace rollback completo", async () => {
    const antes = await contar();
    await expect(
      aplicar({
        personas: [
          persona("a", "Nueva Uno", "clave", "b"),
          persona("b", "Nueva Dos", "clave", "a"),
          persona("z", "Nueva Tres", "yo", null),
        ],
      }),
    ).rejects.toThrow(/ciclo/i);
    expect(await contar()).toBe(antes);
  });

  it("un ciclo que pasa por una persona existente también deshace todo", async () => {
    const antes = await contar();
    const alma = await idDe("Alma");
    const carla = await idDe("Carla");
    // Carla -> Bruno -> Alma; Alma pasa a reportar a Carla.
    await expect(
      aplicar({
        personas: [
          persona("n", "Nueva Cuatro", "yo", null),
          persona("a", "Alma", "id", carla, { id: alma }),
        ],
      }),
    ).rejects.toThrow(/ciclo/i);
    expect(await contar()).toBe(antes);
  });

  it("no actualiza personas de otro usuario ni acepta jefes ajenos", async () => {
    const otro = await crearUsuario(db);
    const ajena = (await db.query<{ id: string }>(
      "insert into public.personas (user_id, nombre) values ($1, 'Ajena') returning id",
      [otro],
    )).rows[0].id;
    await expect(aplicar({ personas: [persona("a", "Ajena", "yo", null, { id: ajena })] })).rejects.toThrow();
    await expect(aplicar({ personas: [persona("a", "Intrusa", "id", ajena)] })).rejects.toThrow();
    expect((await db.query("select 1 from public.personas where nombre = 'Intrusa'")).rows).toHaveLength(0);
  });

  it("exige aal2 y rechaza planes mal formados", async () => {
    await expect(aplicar({ personas: [persona("a", "Sin Aal2", "yo", null)] }, uid, "aal1")).rejects.toThrow();
    await expect(aplicar({ foo: [] })).rejects.toThrow(/no válido/i);
    await expect(aplicar({ personas: [persona("a", "Dup", "yo", null), persona("a", "Dup2", "yo", null)] })).rejects.toThrow(/clave/i);
  });

  it("conserva la grafía con acentos y actualiza el resto de campos", async () => {
    const id = (await db.query<{ id: string }>(
      "insert into public.personas (user_id, nombre, cargo) values ($1, 'José Ramírez', 'Analista') returning id",
      [uid],
    )).rows[0].id;
    const [{ r }] = await aplicar({
      personas: [persona("k", "  jose   ramirez ", "yo", null, { id, cargo: "Jefe de Compras" })],
    });
    expect(r.actualizadas).toBe(1);
    const f = (await db.query<{ nombre: string; cargo: string }>("select nombre, cargo from public.personas where id = $1", [id])).rows[0];
    expect(f).toEqual({ nombre: "José Ramírez", cargo: "Jefe de Compras" });
    // Un nombre realmente distinto sí se actualiza
    await aplicar({ personas: [persona("k", "José R. Ramírez", "mantener", null, { id })] });
    expect((await db.query<{ nombre: string }>("select nombre from public.personas where id = $1", [id])).rows[0].nombre).toBe("José R. Ramírez");
  });

  it("jefe_tipo mantener no toca el jefe actual", async () => {
    const jefe = await idDe("Alma");
    const id = (await db.query<{ id: string }>(
      "insert into public.personas (user_id, nombre, jefe_id) values ($1, 'Con Jefe', $2) returning id",
      [uid, jefe],
    )).rows[0].id;
    await aplicar({ personas: [persona("k", "Con Jefe", "mantener", null, { id, cargo: "Nuevo cargo" })] });
    const f = (await db.query<{ jefe_id: string; cargo: string }>("select jefe_id, cargo from public.personas where id = $1", [id])).rows[0];
    expect(f).toEqual({ jefe_id: jefe, cargo: "Nuevo cargo" });
  });

  it("al actualizar, datos_clave es la unión sin duplicados y conserva el orden", async () => {
    const id = (await db.query<{ id: string }>(
      "insert into public.personas (user_id, nombre, datos_clave) values ($1, 'Con Datos', array['A']) returning id",
      [uid],
    )).rows[0].id;
    const leer = async () =>
      (await db.query<{ datos_clave: string[] }>("select datos_clave from public.personas where id = $1", [id])).rows[0].datos_clave;
    await aplicar({ personas: [persona("k", "Con Datos", "mantener", null, { id, datos_clave: ["B", "a"] })] });
    expect(await leer()).toEqual(["A", "B"]);
    // Recortando espacios y sin distinguir mayúsculas; los nuevos van al final
    await aplicar({ personas: [persona("k", "Con Datos", "mantener", null, { id, datos_clave: [" b ", "C", "c"] })] });
    expect(await leer()).toEqual(["A", "B", "C"]);
    // Lista vacía = no cambia
    await aplicar({ personas: [persona("k", "Con Datos", "mantener", null, { id, datos_clave: [] })] });
    expect(await leer()).toEqual(["A", "B", "C"]);
  });
});
