import { describe, expect, it } from "vitest";
import { proximaFechaDesde, siguienteFechaRecordatorio } from "./recordatorios";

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

describe("proximaFechaDesde", () => {
  it("salta los años vencidos hasta pasar hoy", () => {
    expect(proximaFechaDesde("2024-03-01", "2026-12-08")).toBe("2027-03-01");
  });

  it("si la fecha es hoy, va al año siguiente", () => {
    expect(proximaFechaDesde("2026-12-08", "2026-12-08")).toBe("2027-12-08");
  });

  it("una fecha futura avanza solo un año", () => {
    expect(proximaFechaDesde("2027-01-10", "2026-12-08")).toBe("2028-01-10");
  });

  it("29/2 cae en 28/2 en años no bisiestos", () => {
    expect(proximaFechaDesde("2024-02-29", "2026-12-08")).toBe("2027-02-28");
    expect(proximaFechaDesde("2024-02-29", "2027-02-28")).toBe("2028-02-28");
  });
});
