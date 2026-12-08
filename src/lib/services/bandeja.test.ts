import { describe, expect, it } from "vitest";
import {
  construirVista,
  filtroDescartable,
  filtroReintentable,
  limiteAtascada,
  motivoConflicto,
  procesandoAtascada,
  UMBRAL_ATASCADA_MS,
  type Registro } from "./bandeja";

const base = {
  id: "c-1",
  canal: "App",
  created_at: "2026-12-08T10:00:00Z",
  updated_at: "2026-12-08T10:00:00Z",
  estado: "pendiente_aprobacion",
  texto_original: "texto",
  error_detalle: null,
  aplicados_json: [],
};
const cerrar = { tipo: "cerrar_item", ref: { tabla: "delegados", id: "d-1", updated_at: "2026-12-08T10:00:00+00:00" } };

describe("construirVista", () => {
  it("separa acciones válidas, conflictos guardados e ilegibles", () => {
    const v = construirVista({
      ...base,
      propuesta_json: {
        acciones: [{ ...cerrar, conflicto: "Cambió desde la propuesta." }, { tipo: "borrar_todo" }, { tipo: "pregunta", persona: null, pregunta: "p", tema: "t", area: "a", es_critica: false }],
        descartadas: [{ tipo: "delegado", motivo: "persona inexistente" }],
      },
      aplicados_json: [{ tipo: "pendiente" }],
    });
    expect(v.acciones.map((a) => a.tipo)).toEqual(["cerrar_item", "pregunta"]);
    expect(v.conflictos).toEqual(["Cambió desde la propuesta.", null]);
    expect(v.ilegibles).toBe(1);
    expect(v.descartadas).toHaveLength(1);
    expect(v.yaAplicadas).toBe(1);
  });

  it("tolera una propuesta nula", () => {
    expect(construirVista({ ...base, estado: "procesando", propuesta_json: null }).acciones).toEqual([]);
  });
});

describe("motivoConflicto", () => {
  const accion = construirVista({ ...base, propuesta_json: { acciones: [cerrar] } }).acciones[0];
  const reg = (extra: Partial<Registro> = {}): Record<string, Registro> => ({
    "delegados:d-1": { titulo: "t", updated_at: "2026-12-08T10:00:00.000000+00:00", abierto: true, actual: {}, ...extra },
  });

  it("sin conflicto si coincide la versión y sigue abierto (formatos distintos de fecha)", () => {
    expect(motivoConflicto(accion, null, reg())).toBeNull();
  });
  it("detecta cambio, cierre, desaparición y conflicto guardado", () => {
    expect(motivoConflicto(accion, null, reg({ updated_at: "2026-12-08T11:00:00+00:00" }))).toBe("Cambió desde la propuesta.");
    expect(motivoConflicto(accion, null, reg({ abierto: false }))).toBe("Ya no está abierto.");
    expect(motivoConflicto(accion, null, {})).toBe("El registro ya no existe.");
    expect(motivoConflicto(accion, "x", reg())).toBe("x");
  });
});

describe("procesando atascada", () => {
  const t0 = Date.parse("2026-12-08T10:00:00Z");
  it("solo es atascada si está en procesando y pasaron más de 2 minutos", () => {
    expect(procesandoAtascada("procesando", "2026-12-08T10:00:00Z", t0 + UMBRAL_ATASCADA_MS)).toBe(false);
    expect(procesandoAtascada("procesando", "2026-12-08T10:00:00Z", t0 + UMBRAL_ATASCADA_MS + 1)).toBe(true);
    expect(procesandoAtascada("error", "2026-12-08T10:00:00Z", t0 + 10 * UMBRAL_ATASCADA_MS)).toBe(false);
    expect(procesandoAtascada("procesando", "no-fecha", t0 + 10 * UMBRAL_ATASCADA_MS)).toBe(false);
  });
  it("los filtros condicionales usan el límite de 2 minutos", () => {
    const limite = limiteAtascada(t0);
    expect(limite).toBe("2026-12-08T09:58:00.000Z");
    expect(filtroReintentable(limite)).toBe("estado.eq.error,and(estado.eq.procesando,updated_at.lt.2026-12-08T09:58:00.000Z)");
    expect(filtroDescartable(limite)).toBe(
      "estado.in.(pendiente_aprobacion,error),and(estado.eq.procesando,updated_at.lt.2026-12-08T09:58:00.000Z)",
    );
  });
});
