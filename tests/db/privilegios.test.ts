import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comoServicio, comoUsuario, crearDb, crearUsuario } from "./harness";

describe("privilegios de tablas", () => {
  let db: PGlite;
  let u: string;

  beforeAll(async () => {
    db = await crearDb();
    u = await crearUsuario(db);
    await comoUsuario(db, u, "select public.asegurar_inicializacion('Ana')");
    await comoUsuario(
      db,
      u,
      "insert into public.agent_tokens (user_id, nombre, permiso, token_hash, prefijo) values ($1, 'x', 'capture:write', repeat('b', 64), 'p')",
      [u],
    );
  });
  afterAll(async () => {
    await db.close();
  });

  it("authenticated aal2 hace select, insert, update y delete en personas", async () => {
    const ins = await comoUsuario<{ id: string }>(
      db,
      u,
      "insert into public.personas (user_id, nombre) values ($1, 'Beto') returning id",
      [u],
    );
    expect(ins).toHaveLength(1);
    const sel = await comoUsuario(
      db,
      u,
      "select id from public.personas where id = $1",
      [ins[0].id],
    );
    expect(sel).toHaveLength(1);
    const upd = await comoUsuario(
      db,
      u,
      "update public.personas set nombre = 'Beto 2' where id = $1 returning id",
      [ins[0].id],
    );
    expect(upd).toHaveLength(1);
    const del = await comoUsuario(
      db,
      u,
      "delete from public.personas where id = $1 returning id",
      [ins[0].id],
    );
    expect(del).toHaveLength(1);
  });

  it("authenticated puede leer delegados_con_semaforo", async () => {
    await expect(
      comoUsuario(db, u, "select * from public.delegados_con_semaforo"),
    ).resolves.toBeDefined();
  });

  it("authenticated no puede borrar agent_tokens", async () => {
    await expect(
      comoUsuario(db, u, "delete from public.agent_tokens"),
    ).rejects.toThrow(/permission denied/i);
  });

  it("authenticated no puede insertar en agent_access_log", async () => {
    await expect(
      comoUsuario(
        db,
        u,
        "insert into public.agent_access_log (user_id, ruta, metodo, estado_http, resultado) values ($1, '/x', 'GET', 200, 'ok')",
        [u],
      ),
    ).rejects.toThrow(/permission denied|row-level security/i);
  });

  it("anon no puede leer personas (42501)", async () => {
    await db.exec("set role anon;");
    try {
      await expect(
        db.query("select * from public.personas"),
      ).rejects.toMatchObject({ code: "42501" });
    } finally {
      await db.exec("reset role;");
    }
  });

  it("service_role inserta en agent_access_log", async () => {
    const tok = await comoServicio<{ id: string }>(
      db,
      "select id from public.agent_tokens limit 1",
    );
    const filas = await comoServicio(
      db,
      "insert into public.agent_access_log (user_id, token_id, ruta, metodo, estado_http, resultado) values ($1, $2, '/x', 'GET', 200, 'ok') returning id",
      [u, tok[0].id],
    );
    expect(filas).toHaveLength(1);
  });
});
