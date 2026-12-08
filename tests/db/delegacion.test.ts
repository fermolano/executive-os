import type { PGlite } from "@electric-sql/pglite";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";
import { cerrarDelegado } from "@/lib/services/delegados";
import { completarPendiente, delegarPendiente, ErrorDelegar } from "@/lib/services/pendientes";
import { comoServicio, comoUsuario, crearDb, crearUsuario } from "./harness";

// Adaptador mínimo del query builder de supabase-js (update + eq + in + select) y de rpc,
// ejecutado como authenticated/aal2 sobre PGlite. Los errores de Postgres se devuelven
// como { code, message }, igual que PostgREST.
const comoJson = (fila: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(fila).map(([k, v]) => [k, v instanceof Date ? v.toISOString().slice(0, 10) : v]));

type ErrorPg = { code?: string; message?: string };
const aError = (e: unknown): ErrorPg => ({ code: (e as ErrorPg).code, message: (e as ErrorPg).message });

function adaptador(db: PGlite, uid: string): SupabaseClient<Database> {
  function tabla(nombre: string) {
    let cambio: Record<string, unknown> = {};
    const filtros: { col: string; op: "=" | "in"; v: unknown }[] = [];
    let retorna = "";
    const b = {
      update(c: Record<string, unknown>) {
        cambio = c;
        return b;
      },
      eq(col: string, v: unknown) {
        filtros.push({ col, op: "=", v });
        return b;
      },
      in(col: string, v: unknown[]) {
        filtros.push({ col, op: "in", v });
        return b;
      },
      select(c = "*") {
        retorna = c;
        return b;
      },
      then(res: (v: unknown) => unknown, rej: (e: unknown) => unknown) {
        const claves = Object.keys(cambio);
        const params: unknown[] = claves.map((k) => cambio[k]);
        const where = filtros
          .map((f) => {
            params.push(f.v);
            return f.op === "=" ? `${f.col} = $${params.length}` : `${f.col} = any($${params.length})`;
          })
          .join(" and ");
        const sql = `update public.${nombre} set ${claves.map((k, i) => `${k} = $${i + 1}`).join(", ")} where ${where}${retorna ? ` returning ${retorna}` : ""}`;
        return comoUsuario(db, uid, sql, params)
          .then((rows) => ({ data: rows.map((r) => comoJson(r as Record<string, unknown>)), error: null }))
          .catch((e) => ({ data: null, error: aError(e) }))
          .then(res, rej);
      },
    };
    return b;
  }
  async function rpc(nombre: string, args: Record<string, unknown>) {
    const claves = Object.keys(args);
    const sql = `select public.${nombre}(${claves.map((k, i) => `${k} := $${i + 1}`).join(", ")}) as r`;
    try {
      const rows = await comoUsuario<{ r: unknown }>(db, uid, sql, claves.map((k) => args[k]));
      return { data: rows[0]?.r ?? null, error: null };
    } catch (e) {
      return { data: null, error: aError(e) };
    }
  }
  return { from: tabla, rpc } as unknown as SupabaseClient<Database>;
}

describe("delegación (PGlite)", () => {
  let db: PGlite;
  let uid: string;
  let cliente: SupabaseClient<Database>;
  let ana: string;
  let inactivo: string;
  let yo: string;

  const persona = async (nombre: string, activo: boolean, esYo: boolean) =>
    (
      await db.query<{ id: string }>(
        "insert into public.personas (user_id, nombre, activo, es_yo) values ($1, $2, $3, $4) returning id",
        [uid, nombre, activo, esYo],
      )
    ).rows[0].id;
  const pendiente = async (titulo = "Enviar informe") =>
    (await db.query<{ id: string }>("insert into public.pendientes (user_id, titulo) values ($1, $2) returning id", [uid, titulo]))
      .rows[0].id;
  const estado = async (tabla: string, id: string) =>
    (await comoServicio<{ estado: string }>(db, `select estado from public.${tabla} where id = $1`, [id]))[0].estado;

  beforeAll(async () => {
    db = await crearDb();
    uid = await crearUsuario(db);
    cliente = adaptador(db, uid);
    ana = await persona("Ana", true, false);
    inactivo = await persona("Beto", false, false);
    yo = await persona("Yo", true, true);
  }, 60_000);

  const entrada = (pendienteId: string, personaId: string, fechaCheckin: string | null = null) => ({
    pendienteId,
    personaId,
    fechaLimite: "2026-12-20",
    fechaCheckin,
  });

  it("delega: el pendiente pasa a Delegado y se crea la fila en delegados", async () => {
    const p = await pendiente();
    const id = await delegarPendiente(cliente, entrada(p, ana, "2026-12-15"));
    expect(await estado("pendientes", p)).toBe("Delegado");
    const filas = await comoServicio<{ tarea: string; persona_id: string; estado: string; pendiente_origen_id: string }>(
      db,
      "select tarea, persona_id, estado, pendiente_origen_id from public.delegados where id = $1",
      [id],
    );
    expect(filas).toEqual([{ tarea: "Enviar informe", persona_id: ana, estado: "Abierto", pendiente_origen_id: p }]);
  });

  it("delegar dos veces da el mensaje 'ya fue delegado'", async () => {
    const p = await pendiente();
    await delegarPendiente(cliente, entrada(p, ana));
    await expect(delegarPendiente(cliente, entrada(p, ana))).rejects.toThrow("Ese pendiente ya fue delegado o completado.");
    await expect(delegarPendiente(cliente, entrada(p, ana))).rejects.toBeInstanceOf(ErrorDelegar);
  });

  it("un responsable inactivo o el nodo yo da el mensaje de responsable no válido", async () => {
    const p = await pendiente();
    await expect(delegarPendiente(cliente, entrada(p, inactivo))).rejects.toThrow("Elige un responsable activo de tu equipo.");
    await expect(delegarPendiente(cliente, entrada(p, yo))).rejects.toThrow("Elige un responsable activo de tu equipo.");
    expect(await estado("pendientes", p)).toBe("Pendiente");
  });

  it("un check-in posterior al límite da el mensaje de check-in y no cambia el pendiente", async () => {
    const p = await pendiente();
    await expect(delegarPendiente(cliente, entrada(p, ana, "2026-12-25"))).rejects.toThrow(
      "El check-in no puede ser posterior a la fecha límite.",
    );
    expect(await estado("pendientes", p)).toBe("Pendiente");
  });

  it("un pendiente inexistente da el mensaje de no existe", async () => {
    await expect(delegarPendiente(cliente, entrada("00000000-0000-4000-8000-000000000000", ana))).rejects.toThrow(
      "Ese pendiente ya no existe.",
    );
  });

  it("cerrarDelegado: Abierto pasa a Completado y un segundo cierre devuelve false", async () => {
    const p = await pendiente();
    const id = await delegarPendiente(cliente, entrada(p, ana));
    expect(await cerrarDelegado(cliente, id, "Completado")).toBe(true);
    expect(await estado("delegados", id)).toBe("Completado");
    expect(await cerrarDelegado(cliente, id, "Cancelado")).toBe(false);
    expect(await estado("delegados", id)).toBe("Completado");
  });

  it("completarPendiente: completa una vez y luego devuelve false", async () => {
    const p = await pendiente();
    expect(await completarPendiente(cliente, p)).toBe(true);
    expect(await estado("pendientes", p)).toBe("Completado");
    expect(await completarPendiente(cliente, p)).toBe(false);
  });

  it("completarPendiente no completa un pendiente ya delegado", async () => {
    const p = await pendiente();
    await delegarPendiente(cliente, entrada(p, ana));
    expect(await completarPendiente(cliente, p)).toBe(false);
    expect(await estado("pendientes", p)).toBe("Delegado");
  });
});
