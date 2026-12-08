import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import { revocarTokenEnDb } from "./agent-tokens";

function fakeDb(resultado: { data: { id: string }[] | null; error: { code: string } | null }) {
  const cadena: Record<string, unknown> = {};
  for (const m of ["update", "eq", "is"]) cadena[m] = () => cadena;
  cadena.select = async () => resultado;
  return { from: () => cadena } as unknown as SupabaseClient<Database>;
}

describe("revocarTokenEnDb", () => {
  it("ok cuando afecta una fila", async () => {
    expect(await revocarTokenEnDb(fakeDb({ data: [{ id: "a" }], error: null }), "a")).toBe(true);
  });
  it("false cuando no coincide ninguna fila (inexistente o ya revocado)", async () => {
    expect(await revocarTokenEnDb(fakeDb({ data: [], error: null }), "a")).toBe(false);
  });
  it("lanza si la base devuelve error", async () => {
    await expect(revocarTokenEnDb(fakeDb({ data: null, error: { code: "X" } }), "a")).rejects.toThrow();
  });
});
