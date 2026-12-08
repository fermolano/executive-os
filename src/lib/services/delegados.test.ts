import { describe, expect, it } from "vitest";
import { filtrarDelegados, type DelegadoConSemaforo } from "./delegados";

function d(id: string, personaId: string, semaforo: DelegadoConSemaforo["semaforo"]): DelegadoConSemaforo {
  return { id, persona_id: personaId, semaforo, tarea: id } as DelegadoConSemaforo;
}

const items = [d("1", "ana", "Vencido"), d("2", "beto", "A tiempo"), d("3", "carla", "Próximo"), d("4", "ana", "A tiempo")];
const base = { yoId: "yo", jefes: { ana: "yo", beto: "ana", carla: "yo" } as Record<string, string | null> };

describe("filtrarDelegados", () => {
  it("sin filtros devuelve todo", () => {
    expect(filtrarDelegados(items, base)).toHaveLength(4);
  });
  it("soloReportesDirectos deja solo personas cuyo jefe es yo", () => {
    expect(filtrarDelegados(items, { ...base, soloReportesDirectos: true }).map((i) => i.id)).toEqual(["1", "3", "4"]);
  });
  it("filtra por responsable y semáforo", () => {
    expect(filtrarDelegados(items, { ...base, personaId: "ana" }).map((i) => i.id)).toEqual(["1", "4"]);
    expect(filtrarDelegados(items, { ...base, semaforo: "Próximo" }).map((i) => i.id)).toEqual(["3"]);
  });
});
