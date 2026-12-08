import { describe, expect, it } from "vitest";
import { validarPropuesta } from "./esquemas";

const ctx = { personaIds: new Set(["p-1", "p-2", "a", "b"]) };

function pendiente(persona: unknown, extra: Record<string, unknown> = {}) {
  return {
    tipo: "pendiente",
    titulo: "Revisar contrato",
    notas: "",
    prioridad: "Media",
    fecha_limite: "2026-12-10",
    persona,
    ...extra,
  };
}

const propuesta = (...acciones: unknown[]) => ({ acciones, resumen: "r" });

describe("validarPropuesta", () => {
  it("acepta una propuesta válida con persona existente", () => {
    const r = validarPropuesta(propuesta(pendiente({ id: "p-1" })), ctx);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.propuesta.acciones).toHaveLength(1);
      expect(r.propuesta.descartadas).toEqual([]);
    }
  });

  it("descarta la acción con un id de persona inexistente y la marca", () => {
    const r = validarPropuesta(propuesta(pendiente({ id: "no-existe" }), pendiente({ id: "p-2" })), ctx);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.propuesta.acciones).toHaveLength(1);
      expect(r.propuesta.descartadas).toHaveLength(1);
      expect(r.propuesta.descartadas[0].tipo).toBe("pendiente");
    }
  });

  it("conserva la persona ambigua con 2 o más candidatos", () => {
    const r = validarPropuesta(propuesta(pendiente({ ambigua: ["a", "b"] })), ctx);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.propuesta.acciones).toHaveLength(1);
      expect((r.propuesta.acciones[0] as { persona: unknown }).persona).toEqual({ ambigua: ["a", "b"] });
    }
  });

  it("descarta la ambigua sin candidatos válidos", () => {
    const r = validarPropuesta(propuesta(pendiente({ ambigua: ["x", "y"] })), ctx);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.propuesta.acciones).toHaveLength(0);
      expect(r.propuesta.descartadas).toHaveLength(1);
    }
  });

  it("convierte la ambigua con un solo candidato válido en { id }", () => {
    const r = validarPropuesta(propuesta(pendiente({ ambigua: ["a", "x"] })), ctx);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.propuesta.acciones).toHaveLength(1);
      expect((r.propuesta.acciones[0] as { persona: unknown }).persona).toEqual({ id: "a" });
    }
  });

  it("descarta una referencia nueva_ref que no declara ninguna persona_nueva", () => {
    const r = validarPropuesta(propuesta(pendiente({ nueva_ref: "x" })), ctx);
    expect(r.ok && r.propuesta.descartadas.length).toBe(1);
  });

  it("acepta nueva_ref declarada por una persona_nueva de la misma captura", () => {
    const nueva = {
      tipo: "persona_nueva",
      ref: "x",
      nombre: "Zoila Quintero",
      cargo: "",
      area: "",
      categoria: "Interno",
      apodos_descriptores: "",
      datos_clave: [],
    };
    const r = validarPropuesta(propuesta(nueva, pendiente({ nueva_ref: "x" })), ctx);
    expect(r.ok && r.propuesta.acciones.length).toBe(2);
  });

  it("falla con una fecha que no es ISO", () => {
    const r = validarPropuesta(propuesta(pendiente({ id: "p-1" }, { fecha_limite: "08/12/2026" })), ctx);
    expect(r.ok).toBe(false);
  });

  it("falla con una fecha ISO imposible", () => {
    const r = validarPropuesta(propuesta(pendiente({ id: "p-1" }, { fecha_limite: "2026-02-31" })), ctx);
    expect(r.ok).toBe(false);
  });

  it("devuelve ok:false con texto que no es JSON", () => {
    expect(validarPropuesta("no es json", ctx).ok).toBe(false);
  });

  it("el error no incluye el contenido recibido", () => {
    const r = validarPropuesta(propuesta(pendiente({ id: "p-1" }, { fecha_limite: "SECRETO-123" })), ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).not.toContain("SECRETO-123");
  });

  it("rechaza más de 20 acciones", () => {
    const muchas = Array.from({ length: 21 }, () => pendiente({ id: "p-1" }));
    expect(validarPropuesta(propuesta(...muchas), ctx).ok).toBe(false);
  });
});
