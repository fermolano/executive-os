import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comoServicio, comoUsuario, crearDb, crearUsuario } from "./harness";

const INS_TOKEN =
  "insert into public.agent_tokens (user_id, nombre, permiso, token_hash, prefijo) values ($1, 'x', 'capture:write', repeat('b', 64), 'p')";

describe("RLS exige AAL2", () => {
  let db: PGlite;
  let u: string;

  beforeAll(async () => {
    db = await crearDb();
    u = await crearUsuario(db);
    await comoUsuario(db, u, "select public.asegurar_inicializacion('Ana')");
    await comoUsuario(
      db,
      u,
      "insert into public.capturas (user_id, texto_original) values ($1, 'hola')",
      [u],
    );
    await comoUsuario(db, u, INS_TOKEN, [u]);
  });
  afterAll(async () => {
    await db.close();
  });

  it("aal2 lee y escribe", async () => {
    const filas = await comoUsuario(db, u, "select id from public.personas");
    expect(filas.length).toBeGreaterThan(0);
  });

  it("aal1 ve 0 filas en todas las tablas", async () => {
    for (const t of [
      "ajustes_usuario",
      "capturas",
      "personas",
      "agent_tokens",
      "agent_access_log",
    ]) {
      const filas = await comoUsuario(
        db, u, `select 1 from public.${t}`, [], "aal1",
      );
      expect(filas, t).toHaveLength(0);
    }
  });

  it("aal1 no puede insertar en personas, capturas ni agent_tokens", async () => {
    await expect(
      comoUsuario(db, u, "insert into public.personas (user_id, nombre) values ($1, 'x')", [u], "aal1"),
    ).rejects.toThrow(/row-level security/);
    await expect(
      comoUsuario(db, u, "insert into public.capturas (user_id, texto_original) values ($1, 'x')", [u], "aal1"),
    ).rejects.toThrow(/row-level security/);
    await expect(comoUsuario(db, u, INS_TOKEN, [u], "aal1")).rejects.toThrow(
      /row-level security/,
    );
  });

  it("aal1 no puede actualizar ni borrar", async () => {
    const upd = await comoUsuario(
      db, u, "update public.personas set cargo = 'hack' returning id", [], "aal1",
    );
    expect(upd).toHaveLength(0);
    const del = await comoUsuario(
      db, u, "delete from public.capturas returning id", [], "aal1",
    );
    expect(del).toHaveLength(0);
  });

  it("asegurar_inicializacion con aal1 falla y con aal2 funciona", async () => {
    const u2 = await crearUsuario(db);
    await expect(
      comoUsuario(db, u2, "select public.asegurar_inicializacion('Bea')", [], "aal1"),
    ).rejects.toThrow();
    const antes = await comoServicio(db, "select 1 from public.personas where user_id = $1", [u2]);
    expect(antes).toHaveLength(0);
    await comoUsuario(db, u2, "select public.asegurar_inicializacion('Bea')");
    const despues = await comoServicio(db, "select 1 from public.personas where user_id = $1", [u2]);
    expect(despues).toHaveLength(1);
  });

  it("service_role sigue leyendo todo", async () => {
    const filas = await comoServicio(db, "select id from public.capturas");
    expect(filas.length).toBeGreaterThan(0);
    const tokens = await comoServicio(db, "select id from public.agent_tokens");
    expect(tokens.length).toBeGreaterThan(0);
  });
});
