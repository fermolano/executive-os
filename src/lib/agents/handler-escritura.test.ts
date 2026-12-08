import { describe, expect, it } from "vitest";
import { crearHandlerEscritura } from "./handler-escritura";
import { crearRepoFalso } from "./repo-falso";
import { generarToken } from "./tokens";

const post = (token: string, cuerpo: string) =>
  new Request("https://eos.test/api/agent/pendientes", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: cuerpo });

describe("crearHandlerEscritura", () => {
  it("sin el alcance responde 403", async () => {
    const { token } = generarToken();
    const fake = crearRepoFalso({ token: { id: "t", user_id: "u1", alcances: ["capture:write"], revocado_at: null } });
    const handler = crearHandlerEscritura({ repo: fake.repo, alcance: "pendientes:write", escribir: async () => ({ ok: true, id: "1", detalle: "ok" }) });
    const res = await handler(post(token, "{}"));
    expect(res.status).toBe(403);
  });

  it("con el alcance escribe, responde JSON y el log no trae el cuerpo", async () => {
    const { token } = generarToken();
    const fake = crearRepoFalso({ token: { id: "t", user_id: "u1", alcances: ["pendientes:write"], revocado_at: null } });
    const handler = crearHandlerEscritura({ repo: fake.repo, alcance: "pendientes:write", escribir: async (userId) => ({ ok: true, id: "p1", detalle: `creado para ${userId}` }) });
    const res = await handler(post(token, '{"titulo":"SECRETO"}'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "p1", detalle: "creado para u1" });
    expect(JSON.stringify(fake.log)).not.toContain("SECRETO");
  });

  it("JSON inválido responde 400 entrada_invalida", async () => {
    const { token } = generarToken();
    const fake = crearRepoFalso({ token: { id: "t", user_id: "u1", alcances: ["pendientes:write"], revocado_at: null } });
    const handler = crearHandlerEscritura({ repo: fake.repo, alcance: "pendientes:write", escribir: async () => ({ ok: true, id: "1", detalle: "ok" }) });
    const res = await handler(post(token, "no-json"));
    expect(res.status).toBe(400);
    expect(fake.log.at(-1)?.resultado).toBe("entrada_invalida");
  });
});
