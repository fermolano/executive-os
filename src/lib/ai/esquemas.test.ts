import { describe, expect, it } from "vitest";
import { validarAccionesAprobacion, validarPropuesta, type ItemAbierto } from "./esquemas";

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

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";
const UUID_ITEM = "33333333-3333-4333-8333-333333333333";
const ACT = "2026-12-08T10:00:00.123456+00:00";
const item: ItemAbierto = {
  id: "i-1",
  tabla: "pendientes",
  titulo: "Enviar informe",
  persona: "Ana",
  fecha: "2026-12-10",
  updated_at: ACT,
};
const ctxItems = {
  personaIds: new Set(["p-1", "p-2"]),
  items: [item, { ...item, id: "i-2", tabla: "delegados" as const }],
  versionesPersonas: new Map([["p-1", ACT]]),
};
const ref = (tabla: string, id: string, updated_at = "basura") => ({ tabla, id, updated_at });

describe("acciones de cerrar y actualizar", () => {
  it("actualizar_item con cambios vacíos falla la validación", () => {
    const r = validarPropuesta(
      propuesta({ tipo: "actualizar_item", ref: ref("pendientes", "i-1"), cambios: {} }),
      ctxItems,
    );
    expect(r.ok).toBe(false);
  });

  it("actualizar_persona con cumpleanos_dia sin cumpleanos_mes falla la validación", () => {
    const r = validarPropuesta(
      propuesta({ tipo: "actualizar_persona", ref: ref("personas", "p-1"), cambios: { cumpleanos_dia: 3 } }),
      ctxItems,
    );
    expect(r.ok).toBe(false);
  });

  it("actualizar_persona con cumpleaños imposible falla y con día y mes válidos pasa", () => {
    const mala = propuesta({ tipo: "actualizar_persona", ref: ref("personas", "p-1"), cambios: { cumpleanos_dia: 31, cumpleanos_mes: 4 } });
    expect(validarPropuesta(mala, ctxItems).ok).toBe(false);
    const buena = propuesta({ tipo: "actualizar_persona", ref: ref("personas", "p-1"), cambios: { cumpleanos_dia: 3, cumpleanos_mes: 5 } });
    expect(validarPropuesta(buena, ctxItems).ok).toBe(true);
  });

  it("actualizar_persona sin ningún cambio falla, pero solo datos_clave_agregar es válido", () => {
    expect(validarPropuesta(propuesta({ tipo: "actualizar_persona", ref: ref("personas", "p-1"), cambios: {} }), ctxItems).ok).toBe(false);
    const r = validarPropuesta(
      propuesta({ tipo: "actualizar_persona", ref: ref("personas", "p-1"), cambios: {}, datos_clave_agregar: ["juega tenis"] }),
      ctxItems,
    );
    expect(r.ok).toBe(true);
  });

  it("cerrar_item solo acepta pendientes, delegados y recordatorios; responder_pregunta solo preguntas", () => {
    expect(validarPropuesta(propuesta({ tipo: "cerrar_item", ref: ref("preguntas", "i-1") }), ctxItems).ok).toBe(false);
    expect(validarPropuesta(propuesta({ tipo: "responder_pregunta", ref: ref("pendientes", "i-1"), respuesta: "x" }), ctxItems).ok).toBe(false);
  });

  it("responder_pregunta exige una respuesta no vacía", () => {
    const r = validarPropuesta(propuesta({ tipo: "responder_pregunta", ref: ref("preguntas", "i-1"), respuesta: "  " }), ctxItems);
    expect(r.ok).toBe(false);
  });

  it("reemplaza el updated_at del LLM por el del ítem real", () => {
    const r = validarPropuesta(propuesta({ tipo: "cerrar_item", ref: ref("pendientes", "i-1", "inventado") }), ctxItems);
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.propuesta.acciones[0] as { ref: { updated_at: string } }).ref.updated_at).toBe(ACT);
  });

  it("para personas toma el updated_at de versionesPersonas", () => {
    const r = validarPropuesta(
      propuesta({ tipo: "actualizar_persona", ref: ref("personas", "p-1", ""), cambios: { cargo: "Directora" } }),
      ctxItems,
    );
    expect(r.ok && (r.propuesta.acciones[0] as { ref: { updated_at: string } }).ref.updated_at).toBe(ACT);
  });

  it("descarta refs a ítems que no existen o con la tabla equivocada", () => {
    const r = validarPropuesta(
      propuesta(
        { tipo: "cerrar_item", ref: ref("pendientes", "no-existe") },
        { tipo: "cerrar_item", ref: ref("delegados", "i-1") },
        { tipo: "cerrar_item", ref: ref("pendientes", "i-1") },
      ),
      ctxItems,
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.propuesta.acciones).toHaveLength(1);
      expect(r.propuesta.descartadas).toHaveLength(2);
    }
  });

  it("descarta cambios que apuntan a personas inexistentes o a un jefe que es la propia persona", () => {
    const r = validarPropuesta(
      propuesta(
        { tipo: "actualizar_persona", ref: ref("personas", "p-1"), cambios: { jefe_id: "fantasma" } },
        { tipo: "actualizar_persona", ref: ref("personas", "p-1"), cambios: { jefe_id: "p-1" } },
        { tipo: "actualizar_item", ref: ref("pendientes", "i-1"), cambios: { persona_id: "fantasma" } },
        { tipo: "actualizar_persona", ref: ref("personas", "p-1"), cambios: { jefe_id: "p-2" } },
      ),
      ctxItems,
    );
    expect(r.ok && r.propuesta.acciones).toHaveLength(1);
  });

  it("descarta campos que no aplican a la tabla (prioridad en un delegado)", () => {
    const r = validarPropuesta(
      propuesta({ tipo: "actualizar_item", ref: ref("delegados", "i-2"), cambios: { prioridad: "Alta" } }),
      ctxItems,
    );
    expect(r.ok && r.propuesta.descartadas).toHaveLength(1);
  });

  it("sin items en el contexto, toda acción con ref de ítem se descarta", () => {
    const r = validarPropuesta(propuesta({ tipo: "cerrar_item", ref: ref("pendientes", "i-1") }), ctx);
    expect(r.ok && r.propuesta.descartadas).toHaveLength(1);
  });
});

describe("validarAccionesAprobacion (re-validación en el servidor)", () => {
  const guardada = {
    acciones: [
      { tipo: "cerrar_item", ref: { tabla: "pendientes", id: UUID_ITEM, updated_at: ACT } },
      { tipo: "persona_nueva", ref: "n1" },
    ],
  };
  const cerrar = (extra: Record<string, unknown> = {}) => ({
    tipo: "cerrar_item",
    ref: { tabla: "pendientes", id: UUID_ITEM, updated_at: "el-cliente-miente" },
    ...extra,
  });

  it("acepta, y fuerza el updated_at guardado en la propuesta", () => {
    const r = validarAccionesAprobacion([cerrar()], guardada);
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.acciones[0] as { ref: { updated_at: string } }).ref.updated_at).toBe(ACT);
  });

  it("rechaza un ref que no estaba en la propuesta", () => {
    const r = validarAccionesAprobacion([cerrar({ ref: { tabla: "pendientes", id: UUID_B, updated_at: ACT } })], guardada);
    expect(r.ok).toBe(false);
  });

  it("rechaza JSON del cliente que no pasa el esquema", () => {
    expect(validarAccionesAprobacion([{ tipo: "borrar_todo" }], guardada).ok).toBe(false);
    expect(validarAccionesAprobacion("x", guardada).ok).toBe(false);
    expect(validarAccionesAprobacion([], guardada).ok).toBe(false);
  });

  it("rechaza ids que no son uuid", () => {
    const pendiente = {
      tipo: "pendiente",
      persona: { id: "no-uuid" },
      titulo: "t",
      notas: "",
      prioridad: "Media",
      fecha_limite: null,
    };
    expect(validarAccionesAprobacion([pendiente], guardada).ok).toBe(false);
    const ok = validarAccionesAprobacion([{ ...pendiente, persona: { id: UUID_A } }], guardada);
    expect(ok.ok).toBe(true);
  });

  it("rechaza una persona ambigua sin resolver y una nueva_ref sin declarar", () => {
    const base = { tipo: "pendiente", titulo: "t", notas: "", prioridad: "Media", fecha_limite: null };
    expect(validarAccionesAprobacion([{ ...base, persona: { ambigua: [UUID_A, UUID_B] } }], guardada).ok).toBe(false);
    expect(validarAccionesAprobacion([{ ...base, persona: { nueva_ref: "zz" } }], guardada).ok).toBe(false);
  });
});
