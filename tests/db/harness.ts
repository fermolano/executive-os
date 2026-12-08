import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MIGRATIONS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../supabase/migrations",
);

const PRELUDE = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
grant execute on function auth.jwt() to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

export async function crearDb(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pg_trgm, unaccent } });
  await db.exec(PRELUDE);

  const archivos = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((archivo) => archivo.endsWith(".sql"))
    .sort();

  for (const archivo of archivos) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, archivo), "utf8");
    await db.exec(sql);
  }

  await db.exec(
    "grant usage on schema extensions to anon, authenticated, service_role;",
  );

  return db;
}

export async function crearUsuario(
  db: PGlite,
  id: string = randomUUID(),
): Promise<string> {
  await db.query("insert into auth.users (id) values ($1)", [id]);
  return id;
}

export async function comoUsuario<T = Record<string, unknown>>(
  db: PGlite,
  uid: string,
  sql: string,
  params: unknown[] = [],
  aal: "aal1" | "aal2" = "aal2",
): Promise<T[]> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
    uid,
  ]);
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ sub: uid, aal }),
  ]);
  await db.exec("set role authenticated;");
  try {
    const result = await db.query<T>(sql, params);
    return result.rows;
  } finally {
    await db.exec(
      "reset role; select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claims', '', false);",
    );
  }
}

export async function comoServicio<T = Record<string, unknown>>(
  db: PGlite,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  await db.exec(
    "set role service_role; select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claims', '', false);",
  );
  try {
    const result = await db.query<T>(sql, params);
    return result.rows;
  } finally {
    await db.exec("reset role;");
  }
}
