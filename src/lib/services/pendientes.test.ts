import { describe, expect, it } from "vitest";
import { esFocoCritico, ordenarPendientes, type Pendiente } from "./pendientes";

const HOY = "2026-12-08";

function p(id: string, prioridad: Pendiente["prioridad"], fecha: string | null): Pendiente {
  return { id, titulo: id, notas: "", prioridad, fecha_limite: fecha, persona_id: null, estado: "Pendiente" } as Pendiente;
}

describe("ordenarPendientes", () => {
  it("ordena vencidos, hoy, Alta sin fecha y luego fecha ascendente", () => {
    const items = [p("media-20", "Media", "2026-12-20"), p("alta-sin", "Alta", null), p("baja-hoy", "Baja", "2026-12-08"), p("media-07", "Media", "2026-12-07")];
    expect(ordenarPendientes(items, HOY).map((i) => i.id)).toEqual(["media-07", "baja-hoy", "alta-sin", "media-20"]);
  });

  it("deja los ítems sin fecha al final y no muta la entrada", () => {
    const items = [p("sin", "Media", null), p("futuro", "Baja", "2027-01-01")];
    const copia = [...items];
    expect(ordenarPendientes(items, HOY).map((i) => i.id)).toEqual(["futuro", "sin"]);
    expect(items).toEqual(copia);
  });
});

describe("esFocoCritico", () => {
  it("es verdadero para Alta sin fecha y para fecha de hoy", () => {
    expect(esFocoCritico(p("a", "Alta", null), HOY)).toBe(true);
    expect(esFocoCritico(p("b", "Baja", HOY), HOY)).toBe(true);
    expect(esFocoCritico(p("c", "Media", "2026-12-01"), HOY)).toBe(true);
  });
  it("es falso para Media con fecha futura o sin fecha", () => {
    expect(esFocoCritico(p("d", "Media", "2026-12-20"), HOY)).toBe(false);
    expect(esFocoCritico(p("e", "Media", null), HOY)).toBe(false);
  });
});
