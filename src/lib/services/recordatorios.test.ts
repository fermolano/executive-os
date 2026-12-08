import { describe, expect, it } from "vitest";
import { siguienteFechaRecordatorio } from "./recordatorios";

describe("siguienteFechaRecordatorio", () => {
  it("Anual devuelve la misma fecha del año siguiente", () => {
    expect(siguienteFechaRecordatorio({ fecha_objetivo: "2026-12-08", recurrencia: "Anual" })).toBe("2027-12-08");
  });

  it("Anual con 29/2 cae en 28/2 si el año siguiente no es bisiesto", () => {
    expect(siguienteFechaRecordatorio({ fecha_objetivo: "2028-02-29", recurrencia: "Anual" })).toBe("2029-02-28");
  });

  it("Anual con 28/2 no salta al 29 en un año bisiesto", () => {
    expect(siguienteFechaRecordatorio({ fecha_objetivo: "2027-02-28", recurrencia: "Anual" })).toBe("2028-02-28");
  });

  it("Unico devuelve null", () => {
    expect(siguienteFechaRecordatorio({ fecha_objetivo: "2026-12-08", recurrencia: "Unico" })).toBeNull();
  });
});
