import { describe, expect, it } from "vitest";
import { crearRepoFalso } from "@/lib/agents/repo-falso";
import { generarToken } from "@/lib/agents/tokens";
import { crearHandlerCaptura } from "./handler";

const SECRETO = "TEXTO-SECRETO-DE-LA-CAPTURA";

function montar() {
  const { token } = generarToken("capture:write");
  const fake = crearRepoFalso({
    token: { id: "tok-1", user_id: "user-1", permiso: "capture:write", revocado_at: null },
  });
  const creadas: { userId: string; texto: string }[] = [];
  const handler = crearHandlerCaptura({
    repo: fake.repo,
    crearCaptura: async (userId, texto) => {
      creadas.push({ userId, texto });
      return { id: "cap-1" };
    },
  });
  const pedir = (cuerpo: string | undefined, tipo?: string) =>
    handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, ...(tipo ? { "content-type": tipo } : {}) },
        body: cuerpo,
      }),
    );
  return { pedir, log: fake.log, creadas, token };
}

function sinTexto(log: unknown[]) {
  expect(JSON.stringify(log)).not.toContain(SECRETO);
}

describe("POST /api/agent/capture", () => {
  it("cuerpo vacío: 400 entrada_invalida", async () => {
    const { pedir, log, creadas } = montar();
    const res = await pedir("");
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ resultado: "entrada_invalida", estado_http: 400 });
    expect(creadas).toHaveLength(0);
  });

  it("5.001 caracteres: 413", async () => {
    const { pedir, log, creadas } = montar();
    const res = await pedir("a".repeat(5001));
    expect(res.status).toBe(413);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ resultado: "entrada_invalida", estado_http: 413, tamano_cuerpo: 5001 });
    expect(creadas).toHaveLength(0);
  });

  it("5.000 caracteres pasan", async () => {
    const { pedir } = montar();
    expect((await pedir("a".repeat(5000))).status).toBe(202);
  });

  it("JSON inválido con Content-Type json: 400", async () => {
    const { pedir, log } = montar();
    const res = await pedir(`{"texto": "${SECRETO}`, "application/json");
    expect(res.status).toBe(400);
    expect(log).toHaveLength(1);
    sinTexto(log);
  });

  it("JSON sin texto o con texto que no es cadena: 400", async () => {
    const { pedir } = montar();
    expect((await pedir(JSON.stringify({ otro: 1 }), "application/json")).status).toBe(400);
    expect((await pedir(JSON.stringify({ texto: 5 }), "application/json")).status).toBe(400);
  });

  it("texto plano sin Content-Type: 202", async () => {
    const { pedir, log, creadas } = montar();
    const res = await pedir(SECRETO);
    expect(res.status).toBe(202);
    expect(creadas).toEqual([{ userId: "user-1", texto: SECRETO }]);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ resultado: "ok", estado_http: 202, tamano_cuerpo: SECRETO.length });
    sinTexto(log);
  });

  it("{ texto } válido: 202 { id }", async () => {
    const { pedir, log, creadas } = montar();
    const res = await pedir(JSON.stringify({ texto: SECRETO }), "application/json");
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ id: "cap-1" });
    expect(creadas[0].texto).toBe(SECRETO);
    expect(log).toHaveLength(1);
    sinTexto(log);
  });

  it("el userId viene del token, no del cuerpo", async () => {
    const { pedir, creadas } = montar();
    await pedir(JSON.stringify({ texto: "hola", user_id: "otro" }), "application/json");
    expect(creadas[0].userId).toBe("user-1");
  });

  it("sin token: 401 con una sola entrada y sin crear nada", async () => {
    const fake = crearRepoFalso();
    const handler = crearHandlerCaptura({ repo: fake.repo, crearCaptura: async () => ({ id: "x" }) });
    const res = await handler(new Request("https://eos.test/api/agent/capture", { method: "POST", body: SECRETO }));
    expect(res.status).toBe(401);
    expect(fake.log).toHaveLength(1);
    sinTexto(fake.log);
  });

  it("falla al crear: 500 error, sin filtrar el texto", async () => {
    const { token } = generarToken("capture:write");
    const fake = crearRepoFalso({
      token: { id: "tok-1", user_id: "user-1", permiso: "capture:write", revocado_at: null },
    });
    const handler = crearHandlerCaptura({
      repo: fake.repo,
      crearCaptura: async () => {
        throw new Error(`falló con ${SECRETO}`);
      },
    });
    const res = await handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: SECRETO,
      }),
    );
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain(SECRETO);
    expect(fake.log).toHaveLength(1);
    expect(fake.log[0]).toMatchObject({ resultado: "error", estado_http: 500 });
    sinTexto(fake.log);
  });
});
