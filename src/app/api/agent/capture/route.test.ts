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
  const pedir = (cuerpo: string | undefined, tipo?: string, extra: Record<string, string> = {}) =>
    handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, ...(tipo ? { "content-type": tipo } : {}), ...extra },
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
    const { pedir: p2, log: log2 } = montar();
    expect((await p2("a".repeat(5000))).status).toBe(202);
    expect(log2).toHaveLength(1);
    expect(log2[0]).toMatchObject({ resultado: "ok", estado_http: 202 });
    void pedir;
  });

  it("5.000 caracteres no ASCII escapados en JSON (\\uXXXX) no se rechazan por bytes", async () => {
    const { pedir, log } = montar();
    const cuerpo = `{"texto":"${"\\u00e9".repeat(5000)}"}`;
    expect(cuerpo.length).toBeGreaterThan(20_000);
    const res = await pedir(cuerpo, "application/json", { "content-length": String(cuerpo.length) });
    expect(res.status).toBe(202);
    expect(log).toHaveLength(1);
  });

  it("content-length declarado enorme: 413 y tamano_cuerpo null (fuera de rango)", async () => {
    const { token } = generarToken("capture:write");
    const fake = crearRepoFalso({
      token: { id: "tok-1", user_id: "user-1", permiso: "capture:write", revocado_at: null },
    });
    const handler = crearHandlerCaptura({ repo: fake.repo, crearCaptura: async () => ({ id: "x" }) });
    const res = await handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-length": "99999999999" },
        body: "x",
      }),
    );
    expect(res.status).toBe(413);
    expect(fake.log).toHaveLength(1);
    expect(fake.log[0].tamano_cuerpo).toBeNull();
  });

  it("429 lleva Retry-After: 60", async () => {
    const { token } = generarToken("capture:write");
    const fake = crearRepoFalso({
      token: { id: "tok-1", user_id: "user-1", permiso: "capture:write", revocado_at: null },
      accesosRecientes: 30,
    });
    const handler = crearHandlerCaptura({ repo: fake.repo, crearCaptura: async () => ({ id: "x" }) });
    const res = await handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: "hola",
      }),
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
  });

  it("si el repo falla: 500 text/plain sin detalle y se intenta registrar 'error'", async () => {
    const { token } = generarToken("capture:write");
    const fake = crearRepoFalso();
    fake.repo.buscarTokenPorHash = async () => {
      throw new Error("detalle-interno-de-la-base");
    };
    const handler = crearHandlerCaptura({ repo: fake.repo, crearCaptura: async () => ({ id: "x" }) });
    const res = await handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: "hola",
      }),
    );
    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await res.text()).not.toContain("detalle-interno");
    expect(fake.log).toHaveLength(1);
    expect(fake.log[0]).toMatchObject({ resultado: "error", estado_http: 500 });
    expect(JSON.stringify(fake.log)).not.toContain("detalle-interno");
  });

  it("si el repo y el registro fallan: igual 500 text/plain", async () => {
    const fake = crearRepoFalso();
    fake.repo.buscarTokenPorHash = async () => {
      throw new Error("x");
    };
    fake.repo.registrar = async () => {
      throw new Error("y");
    };
    const handler = crearHandlerCaptura({ repo: fake.repo, crearCaptura: async () => ({ id: "x" }) });
    const res = await handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: "Bearer eos_capture_x" },
        body: "hola",
      }),
    );
    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
  });

  it("lee deps.repo una sola vez por solicitud", async () => {
    const { token } = generarToken("capture:write");
    const fake = crearRepoFalso({
      token: { id: "tok-1", user_id: "user-1", permiso: "capture:write", revocado_at: null },
    });
    let lecturas = 0;
    const handler = crearHandlerCaptura({
      get repo() {
        lecturas++;
        return fake.repo;
      },
      crearCaptura: async () => ({ id: "x" }),
    });
    await handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: "hola",
      }),
    );
    expect(lecturas).toBe(1);
  });

  it("JSON inválido con Content-Type json: 400", async () => {
    const { pedir, log } = montar();
    const res = await pedir(`{"texto": "${SECRETO}`, "application/json");
    expect(res.status).toBe(400);
    expect(log).toHaveLength(1);
    sinTexto(log);
  });

  it("JSON sin texto o con texto que no es cadena: 400, una entrada por solicitud", async () => {
    const { pedir, log } = montar();
    expect((await pedir(JSON.stringify({ otro: 1 }), "application/json")).status).toBe(400);
    expect(log).toHaveLength(1);
    expect((await pedir(JSON.stringify({ texto: 5 }), "application/json")).status).toBe(400);
    expect(log).toHaveLength(2);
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

describe("encolarProceso", () => {
  it("se invoca con el id y el userId del token antes de responder 202", async () => {
    const { token } = generarToken("capture:write");
    const fake = crearRepoFalso({
      token: { id: "tok-1", user_id: "user-1", permiso: "capture:write", revocado_at: null },
    });
    const encoladas: [string, string][] = [];
    const handler = crearHandlerCaptura({
      repo: fake.repo,
      crearCaptura: async () => ({ id: "cap-9" }),
      encolarProceso: (id, userId) => void encoladas.push([id, userId]),
    });
    const res = await handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: "hola",
      }),
    );
    expect(res.status).toBe(202);
    expect(encoladas).toEqual([["cap-9", "user-1"]]);
  });

  it("si encolar lanza, igual responde 202", async () => {
    const { token } = generarToken("capture:write");
    const fake = crearRepoFalso({
      token: { id: "tok-1", user_id: "user-1", permiso: "capture:write", revocado_at: null },
    });
    const handler = crearHandlerCaptura({
      repo: fake.repo,
      crearCaptura: async () => ({ id: "cap-9" }),
      encolarProceso: () => {
        throw new Error("fuera de request");
      },
    });
    const res = await handler(
      new Request("https://eos.test/api/agent/capture", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: "hola",
      }),
    );
    expect(res.status).toBe(202);
  });
});
