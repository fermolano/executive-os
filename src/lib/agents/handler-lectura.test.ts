import { describe, expect, it } from "vitest";
import { crearRepoFalso } from "./repo-falso";
import { generarToken } from "./tokens";
import { crearHandlerLectura } from "./handler-lectura";

describe("crearHandlerLectura", () => {
  it("sin el alcance responde 403 y no llama obtener", async () => {
    const { token } = generarToken();
    const fake = crearRepoFalso({ token: { id: "t", user_id: "u1", alcances: ["briefing:read"], revocado_at: null } });
    let llamadas = 0;
    const handler = crearHandlerLectura({
      repo: fake.repo,
      alcance: "consulta:read",
      obtener: async () => { llamadas++; return "x"; },
      mensaje500: "error",
    });
    const res = await handler(new Request("https://eos.test/api/agent/consulta?q=hola", { headers: { authorization: `Bearer ${token}` } }));
    expect(res.status).toBe(403);
    expect(llamadas).toBe(0);
  });

  it("con el alcance responde 200 texto y registra ok sin la consulta", async () => {
    const { token } = generarToken();
    const fake = crearRepoFalso({ token: { id: "t", user_id: "u1", alcances: ["consulta:read", "briefing:read"], revocado_at: null } });
    const handler = crearHandlerLectura({
      repo: fake.repo,
      alcance: "consulta:read",
      obtener: async (userId, url) => `hola ${userId} ${url.searchParams.get("q")}`,
      mensaje500: "error",
    });
    const res = await handler(new Request("https://eos.test/api/agent/consulta?q=SECRETO", { headers: { authorization: `Bearer ${token}` } }));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("hola u1 SECRETO");
    expect(fake.log).toHaveLength(1);
    expect(JSON.stringify(fake.log)).not.toContain("SECRETO");
  });
});
