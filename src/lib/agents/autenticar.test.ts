import { describe, expect, it } from "vitest";
import { autenticarAgente } from "./autenticar";
import { crearRepoFalso } from "./repo-falso";
import { generarToken, hashToken } from "./tokens";
import type { TokenRow } from "./tipos";

function peticion(token?: string, esquema = "Bearer") {
  return new Request("https://eos.test/api/agent/briefing", {
    method: "GET",
    headers: {
      ...(token ? { authorization: `${esquema} ${token}` } : {}),
      "x-forwarded-for": "203.0.113.7, 10.0.0.1",
      "user-agent": "Instinct/1.0",
    },
  });
}

function tokenFila(permiso: TokenRow["alcances"][number], extra: Partial<TokenRow> = {}) {
  const { token } = generarToken();
  return { token, fila: { id: "tok-1", user_id: "user-1", alcances: [permiso], revocado_at: null, ...extra } as TokenRow };
}

describe("autenticarAgente", () => {
  it("sin encabezado: 401 token_invalido y una entrada de log", async () => {
    const { repo, log } = crearRepoFalso();
    const r = await autenticarAgente(peticion(), "briefing:read", repo);
    expect(r).toMatchObject({ ok: false, status: 401, resultado: "token_invalido" });
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      resultado: "token_invalido",
      estado_http: 401,
      ruta: "/api/agent/briefing",
      metodo: "GET",
      ip: "203.0.113.7",
      user_agent: "Instinct/1.0",
      user_id: null,
      token_id: null,
    });
  });

  it("token desconocido: 401 token_invalido", async () => {
    const { repo, log } = crearRepoFalso({ token: null });
    const r = await autenticarAgente(peticion("eos_briefing_nope"), "briefing:read", repo);
    expect(r).toMatchObject({ ok: false, status: 401, resultado: "token_invalido" });
    expect(log).toHaveLength(1);
  });

  it("acepta 'bearer' en minúsculas", async () => {
    const { token, fila } = tokenFila("briefing:read");
    const { repo, log } = crearRepoFalso({ token: fila });
    const r = await autenticarAgente(peticion(token, "bearer"), "briefing:read", repo);
    expect(r).toEqual({ ok: true, userId: "user-1", tokenId: "tok-1" });
    expect(log).toHaveLength(1);
  });

  it("busca el token por su sha256", async () => {
    const { token, fila } = tokenFila("briefing:read");
    const vistos: string[] = [];
    const { repo } = crearRepoFalso({ token: fila });
    repo.buscarTokenPorHash = async (h) => {
      vistos.push(h);
      return fila;
    };
    await autenticarAgente(peticion(token), "briefing:read", repo);
    expect(vistos).toEqual([hashToken(token)]);
  });

  it("token revocado: 401 token_revocado", async () => {
    const { token, fila } = tokenFila("briefing:read", { revocado_at: "2026-12-01T00:00:00Z" });
    const { repo, log, usos } = crearRepoFalso({ token: fila });
    const r = await autenticarAgente(peticion(token), "briefing:read", repo);
    expect(r).toMatchObject({ ok: false, status: 401, resultado: "token_revocado" });
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ user_id: "user-1", token_id: "tok-1" });
    expect(usos).toHaveLength(0);
  });

  it("permiso distinto: 403 permiso_insuficiente", async () => {
    const { token, fila } = tokenFila("capture:write");
    const { repo, log } = crearRepoFalso({ token: fila });
    const r = await autenticarAgente(peticion(token), "briefing:read", repo);
    expect(r).toMatchObject({ ok: false, status: 403, resultado: "permiso_insuficiente" });
    expect(log).toHaveLength(1);
  });

  it("30 accesos en el último minuto: 429 limite_excedido", async () => {
    const { token, fila } = tokenFila("briefing:read");
    const { repo, log } = crearRepoFalso({ token: fila, accesosRecientes: 30 });
    const r = await autenticarAgente(peticion(token), "briefing:read", repo);
    expect(r).toMatchObject({ ok: false, status: 429, resultado: "limite_excedido" });
    expect(log).toHaveLength(1);
  });

  it("29 accesos todavía pasan", async () => {
    const { token, fila } = tokenFila("briefing:read");
    const { repo } = crearRepoFalso({ token: fila, accesosRecientes: 29 });
    const r = await autenticarAgente(peticion(token), "briefing:read", repo);
    expect(r.ok).toBe(true);
  });

  it("agentesActivos = false: 503 agentes_desactivados", async () => {
    const { token, fila } = tokenFila("briefing:read");
    const { repo, log } = crearRepoFalso({ token: fila, agentesActivos: false });
    const r = await autenticarAgente(peticion(token), "briefing:read", repo);
    expect(r).toMatchObject({ ok: false, status: 503, resultado: "agentes_desactivados" });
    expect(log).toHaveLength(1);
  });

  it("caso válido: ok, una entrada y se llamó marcarUso", async () => {
    const { token, fila } = tokenFila("briefing:read");
    const { repo, log, usos } = crearRepoFalso({ token: fila });
    const r = await autenticarAgente(peticion(token), "briefing:read", repo);
    expect(r).toEqual({ ok: true, userId: "user-1", tokenId: "tok-1" });
    expect(usos).toEqual(["tok-1"]);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ resultado: "ok", estado_http: 200 });
  });

  it("con registrarExito = false no registra en caso válido (lo hace la ruta)", async () => {
    const { token, fila } = tokenFila("briefing:read");
    const { repo, log, usos } = crearRepoFalso({ token: fila });
    const r = await autenticarAgente(peticion(token), "briefing:read", repo, { registrarExito: false });
    expect(r.ok).toBe(true);
    expect(usos).toEqual(["tok-1"]);
    expect(log).toHaveLength(0);
  });

  it("los mensajes de error son texto claro en español y no contienen el token", async () => {
    const { token } = tokenFila("briefing:read");
    const { repo } = crearRepoFalso({ token: null });
    const r = await autenticarAgente(peticion(token), "briefing:read", repo);
    if (r.ok) throw new Error("debía fallar");
    expect(r.mensaje.length).toBeGreaterThan(10);
    expect(r.mensaje).not.toContain(token);
  });

  it("content-length fuera del rango integer de Postgres se registra como null", async () => {
    const { repo, log } = crearRepoFalso();
    const req = new Request("https://eos.test/api/agent/capture", {
      method: "POST",
      headers: { "content-length": "99999999999" },
    });
    await autenticarAgente(req, "capture:write", repo);
    expect(log[0].tamano_cuerpo).toBeNull();
  });

  it("content-length válido se conserva", async () => {
    const { repo, log } = crearRepoFalso();
    const req = new Request("https://eos.test/api/agent/capture", {
      method: "POST",
      headers: { "content-length": "1234" },
    });
    await autenticarAgente(req, "capture:write", repo);
    expect(log[0].tamano_cuerpo).toBe(1234);
  });
});

