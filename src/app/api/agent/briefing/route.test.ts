import { describe, expect, it } from "vitest";
import { crearRepoFalso } from "@/lib/agents/repo-falso";
import { generarToken } from "@/lib/agents/tokens";
import type { Briefing } from "@/lib/briefing/tipos";
import { crearHandlerBriefing } from "./handler";

const briefing: Briefing = {
  fecha: "2026-12-08",
  pendientes_criticos: [
    { id: "1", titulo: "CONTENIDO-DEL-BRIEFING", fecha_limite: null, prioridad: "Alta", persona: null, vencido: false },
  ],
  delegados_alerta: [],
  cumpleanos: [],
  recordatorios: [],
  preguntas_criticas: [],
  capturas_por_aprobar: 0,
};

describe("GET /api/agent/briefing", () => {
  it("devuelve text/plain con el briefing y registra sin contenido", async () => {
    const { token } = generarToken("briefing:read");
    const fake = crearRepoFalso({
      token: { id: "t", user_id: "u1", permiso: "briefing:read", revocado_at: null },
    });
    const pedidos: string[] = [];
    const handler = crearHandlerBriefing({
      repo: fake.repo,
      obtener: async (userId) => {
        pedidos.push(userId);
        return { briefing, incluirDetallePersonal: false };
      },
    });
    const res = await handler(
      new Request("https://eos.test/api/agent/briefing", { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const cuerpo = await res.text();
    expect(cuerpo).toContain("«CONTENIDO-DEL-BRIEFING»");
    expect(pedidos).toEqual(["u1"]);
    expect(fake.log).toHaveLength(1);
    expect(fake.log[0]).toMatchObject({ resultado: "ok", estado_http: 200 });
    expect(JSON.stringify(fake.log)).not.toContain("CONTENIDO-DEL-BRIEFING");
  });

  it("token revocado: 401 en texto plano", async () => {
    const { token } = generarToken("briefing:read");
    const fake = crearRepoFalso({
      token: { id: "t", user_id: "u1", permiso: "briefing:read", revocado_at: "2026-12-01T00:00:00Z" },
    });
    const handler = crearHandlerBriefing({
      repo: fake.repo,
      obtener: async () => {
        throw new Error("no debe llamarse");
      },
    });
    const res = await handler(
      new Request("https://eos.test/api/agent/briefing", { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(fake.log).toHaveLength(1);
  });

  it("un token de captura no sirve (403)", async () => {
    const { token } = generarToken("capture:write");
    const fake = crearRepoFalso({
      token: { id: "t", user_id: "u1", permiso: "capture:write", revocado_at: null },
    });
    const handler = crearHandlerBriefing({ repo: fake.repo, obtener: async () => ({ briefing, incluirDetallePersonal: false }) });
    const res = await handler(
      new Request("https://eos.test/api/agent/briefing", { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(res.status).toBe(403);
  });

  it("error interno: 500 en texto, registrado como error", async () => {
    const { token } = generarToken("briefing:read");
    const fake = crearRepoFalso({
      token: { id: "t", user_id: "u1", permiso: "briefing:read", revocado_at: null },
    });
    const handler = crearHandlerBriefing({
      repo: fake.repo,
      obtener: async () => {
        throw new Error("boom");
      },
    });
    const res = await handler(
      new Request("https://eos.test/api/agent/briefing", { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(res.status).toBe(500);
    expect(fake.log).toHaveLength(1);
    expect(fake.log[0]).toMatchObject({ resultado: "error", estado_http: 500 });
  });

  it("si el repo falla: 500 text/plain sin detalle y se registra 'error'", async () => {
    const { token } = generarToken("briefing:read");
    const fake = crearRepoFalso();
    fake.repo.buscarTokenPorHash = async () => {
      throw new Error("detalle-interno");
    };
    const handler = crearHandlerBriefing({ repo: fake.repo, obtener: async () => ({ briefing, incluirDetallePersonal: false }) });
    const res = await handler(
      new Request("https://eos.test/api/agent/briefing", { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await res.text()).not.toContain("detalle-interno");
    expect(fake.log).toHaveLength(1);
    expect(fake.log[0]).toMatchObject({ resultado: "error", estado_http: 500 });
  });

  it("429 lleva Retry-After: 60", async () => {
    const { token } = generarToken("briefing:read");
    const fake = crearRepoFalso({
      token: { id: "t", user_id: "u1", permiso: "briefing:read", revocado_at: null },
      accesosRecientes: 30,
    });
    const handler = crearHandlerBriefing({ repo: fake.repo, obtener: async () => ({ briefing, incluirDetallePersonal: false }) });
    const res = await handler(
      new Request("https://eos.test/api/agent/briefing", { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
  });
});
