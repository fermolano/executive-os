import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Briefing } from "@/lib/briefing/tipos";
import { crearHandlerCronBriefing, type DepsCronBriefing } from "./handler";

const BRIEFING: Briefing = {
  fecha: "2026-12-08",
  pendientes_criticos: [],
  delegados_alerta: [],
  cumpleanos: [],
  recordatorios: [],
  preguntas_criticas: [],
  capturas_por_aprobar: 0,
};

function montar(destinatarios: DepsCronBriefing["listarDestinatarios"] extends () => Promise<infer R> ? R : never) {
  const enviados: { para: string; asunto: string }[] = [];
  const deps: DepsCronBriefing = {
    listarDestinatarios: async () => destinatarios,
    obtenerBriefing: async () => BRIEFING,
    enviarCorreo: async (p) => {
      enviados.push({ para: p.para, asunto: p.asunto });
    },
  };
  const handler = crearHandlerCronBriefing(deps);
  const pedir = (auth?: string) =>
    handler(new Request("https://eos.test/api/cron/briefing-email", { headers: auth ? { authorization: auth } : {} }));
  return { pedir, enviados, deps };
}

describe("GET /api/cron/briefing-email", () => {
  beforeEach(() => vi.stubEnv("CRON_SECRET", "secreto-123"));
  afterEach(() => vi.unstubAllEnvs());

  it("sin Authorization: 401", async () => {
    const { pedir, enviados } = montar([]);
    expect((await pedir()).status).toBe(401);
    expect((await pedir("Bearer otro-secreto")).status).toBe(401);
    expect((await pedir("Bearer secreto-12")).status).toBe(401);
    expect(enviados).toHaveLength(0);
  });

  it("sin CRON_SECRET en el entorno: 500 genérico, nunca permite", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const { pedir } = montar([]);
    const res = await pedir("Bearer ");
    expect(res.status).toBe(500);
    expect((await pedir("Bearer algo")).status).toBe(500);
  });

  it("sin correo configurado: 200 { enviados: 0 } y no envía", async () => {
    const { pedir, enviados } = montar([]);
    const res = await pedir("Bearer secreto-123");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enviados: 0, fallidos: 0 });
    expect(enviados).toHaveLength(0);
  });

  it("con correo configurado: un envío por usuario", async () => {
    const { pedir, enviados } = montar([
      { user_id: "u1", correo: "a@x.co", incluirDetallePersonal: true },
      { user_id: "u2", correo: "b@x.co", incluirDetallePersonal: false },
    ]);
    const res = await pedir("Bearer secreto-123");
    expect(await res.json()).toEqual({ enviados: 2, fallidos: 0 });
    expect(enviados.map((e) => e.para)).toEqual(["a@x.co", "b@x.co"]);
  });

  it("el fallo de un usuario no detiene a los demás y no filtra datos", async () => {
    const { deps } = montar([]);
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = crearHandlerCronBriefing({
      ...deps,
      listarDestinatarios: async () => [
        { user_id: "u1", correo: "a@x.co", incluirDetallePersonal: true },
        { user_id: "u2", correo: "b@x.co", incluirDetallePersonal: true },
      ],
      enviarCorreo: async (p) => {
        if (p.para === "a@x.co") throw new Error("Resend 500");
      },
    });
    const res = await handler(
      new Request("https://eos.test/x", { headers: { authorization: "Bearer secreto-123" } }),
    );
    expect(await res.json()).toEqual({ enviados: 1, fallidos: 1 });
    expect(JSON.stringify(err.mock.calls)).not.toContain("a@x.co");
    err.mockRestore();
  });
});
