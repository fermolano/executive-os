import type { PGlite } from "@electric-sql/pglite";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/types";
import { marcarRecordatorioHecho } from "@/lib/services/recordatorios";
import { comoUsuario, crearDb, crearUsuario } from "./harness";

// Adaptador mínimo: implementa solo el subconjunto del query builder de supabase-js que usa
// marcarRecordatorioHecho (select/update + eq + maybeSingle) y lo traduce a SQL real sobre
// PGlite con RLS (rol authenticated, aal2). Así se ejecuta la función de producción tal cual.
// PostgREST entrega las fechas como texto ISO; PGlite las parsea a Date.
const comoJson = (fila: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(fila).map(([k, v]) => [k, v instanceof Date ? v.toISOString().slice(0, 10) : v]),
  );

function adaptador(db: PGlite, uid: string): SupabaseClient<Database> {
  function tabla(nombre: string) {
    let modo: "select" | "update" = "select";
    let columnas = "*";
    let cambio: Record<string, unknown> = {};
    const filtros: [string, unknown][] = [];
    let retorna = false;
    const donde = (desde: number) =>
      filtros.length ? " where " + filtros.map(([c], i) => `${c} = $${i + 1 + desde}`).join(" and ") : "";
    const b = {
      select(c = "*") {
        columnas = c;
        retorna = true;
        return b;
      },
      update(c: Record<string, unknown>) {
        modo = "update";
        cambio = c;
        return b;
      },
      eq(c: string, v: unknown) {
        filtros.push([c, v]);
        return b;
      },
      async maybeSingle() {
        const rows = await comoUsuario(
          db,
          uid,
          `select ${columnas} from public.${nombre}${donde(0)}`,
          filtros.map((f) => f[1]),
        );
        return { data: rows[0] ? comoJson(rows[0] as Record<string, unknown>) : null, error: null };
      },
      then(res: (v: unknown) => unknown, rej: (e: unknown) => unknown) {
        const claves = Object.keys(cambio);
        const sql =
          modo === "update"
            ? `update public.${nombre} set ${claves.map((k, i) => `${k} = $${i + 1}`).join(", ")}${donde(claves.length)}${retorna ? ` returning ${columnas}` : ""}`
            : `select ${columnas} from public.${nombre}${donde(0)}`;
        const params = [...claves.map((k) => cambio[k]), ...filtros.map((f) => f[1])];
        return comoUsuario(db, uid, sql, params)
          .then((rows) => ({ data: rows.map((r) => comoJson(r as Record<string, unknown>)), error: null }))
          .then(res, rej);
      },
    };
    return b;
  }
  return { from: tabla } as unknown as SupabaseClient<Database>;
}

describe("marcarRecordatorioHecho (PGlite)", () => {
  let db: PGlite;
  let uid: string;
  let persona: string;

  beforeAll(async () => {
    db = await crearDb();
    uid = await crearUsuario(db);
    const r = await db.query<{ id: string }>(
      "insert into public.personas (user_id, nombre) values ($1, 'Ana') returning id",
      [uid],
    );
    persona = r.rows[0].id;
  }, 60_000);
  afterAll(async () => {
    await db.close();
  });

  async function crear(fecha: string, recurrencia: "Unico" | "Anual") {
    const r = await db.query<{ id: string }>(
      "insert into public.recordatorios_persona (user_id, persona_id, motivo, fecha_objetivo, recurrencia) values ($1, $2, 'x', $3, $4) returning id",
      [uid, persona, fecha, recurrencia],
    );
    return r.rows[0].id;
  }
  const leer = async (id: string) =>
    (
      await db.query<{ estado: string; completado_at: string | null; fecha_objetivo: string }>(
        "select estado, completado_at, to_char(fecha_objetivo, 'YYYY-MM-DD') as fecha_objetivo from public.recordatorios_persona where id = $1",
        [id],
      )
    ).rows[0];

  it("Unico pasa a Hecho con completado_at", async () => {
    const id = await crear("2026-12-01", "Unico");
    expect(await marcarRecordatorioHecho(adaptador(db, uid), id, "2026-12-08")).toBe("completado");
    const f = await leer(id);
    expect(f.estado).toBe("Hecho");
    expect(f.completado_at).not.toBeNull();
  });

  it("llamarlo dos veces sobre un Unico no lo completa dos veces", async () => {
    const id = await crear("2026-12-01", "Unico");
    const cliente = adaptador(db, uid);
    await marcarRecordatorioHecho(cliente, id, "2026-12-08");
    const primera = (await leer(id)).completado_at;
    await expect(marcarRecordatorioHecho(cliente, id, "2026-12-08")).rejects.toThrow();
    expect((await leer(id)).completado_at).toEqual(primera);
  });

  it("Anual se mueve a la primera fecha posterior a hoy y sigue Pendiente", async () => {
    const id = await crear("2024-03-01", "Anual");
    expect(await marcarRecordatorioHecho(adaptador(db, uid), id, "2026-12-08")).toBe("reprogramado");
    expect(await leer(id)).toMatchObject({
      estado: "Pendiente",
      fecha_objetivo: "2027-03-01",
      completado_at: null,
    });
  });
});
