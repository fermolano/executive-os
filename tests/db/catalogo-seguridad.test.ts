import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { crearDb } from "./harness";

// Prueba dirigida por el catálogo: cualquier tabla o vista nueva en public que olvide RLS,
// la política exigir_aal2 o los privilegios correctos hace fallar esta prueba.
const TODOS = "SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER";

describe("catálogo de seguridad del esquema public", () => {
  let db: PGlite;
  let tablas: string[];

  beforeAll(async () => {
    db = await crearDb();
    const r = await db.query<{ t: string }>(
      `select c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'p') order by 1`,
    );
    tablas = r.rows.map((x) => x.t);
  }, 60_000);
  afterAll(async () => {
    await db.close();
  });

  it("hay tablas que revisar", () => {
    expect(tablas.length).toBeGreaterThan(5);
  });

  it("toda tabla tiene RLS activado", async () => {
    const r = await db.query<{ t: string }>(
      `select c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity order by 1`,
    );
    expect(r.rows.map((x) => x.t)).toEqual([]);
  });

  it("toda tabla tiene la política restrictiva exigir_aal2", async () => {
    const r = await db.query<{ t: string }>(
      `select c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'p')
         and not exists (
           select 1 from pg_policy p
           where p.polrelid = c.oid and p.polname = 'exigir_aal2' and not p.polpermissive
         )
       order by 1`,
    );
    expect(r.rows.map((x) => x.t)).toEqual([]);
  });

  it("authenticated tiene al menos SELECT en toda tabla", async () => {
    const sinSelect: string[] = [];
    for (const t of tablas) {
      const r = await db.query<{ ok: boolean }>(
        "select has_table_privilege('authenticated', format('public.%I', $1::text), 'SELECT') as ok",
        [t],
      );
      if (!r.rows[0].ok) sinSelect.push(t);
    }
    expect(sinSelect).toEqual([]);
  });

  it("anon no tiene ningún privilegio en ninguna tabla (ni de columna)", async () => {
    const conAcceso: string[] = [];
    for (const t of tablas) {
      const r = await db.query<{ tabla: boolean; columna: boolean }>(
        `select has_table_privilege('anon', format('public.%I', $1::text), $2) as tabla,
                has_any_column_privilege('anon', format('public.%I', $1::text), 'SELECT, INSERT, UPDATE, REFERENCES') as columna`,
        [t, TODOS],
      );
      if (r.rows[0].tabla || r.rows[0].columna) conAcceso.push(t);
    }
    expect(conAcceso).toEqual([]);
  });

  it("toda vista en public usa security_invoker", async () => {
    const r = await db.query<{ v: string }>(
      `select c.relname as v from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('v', 'm')
         and not coalesce(c.reloptions @> array['security_invoker=true'], false)
       order by 1`,
    );
    expect(r.rows.map((x) => x.v)).toEqual([]);
  });
});
