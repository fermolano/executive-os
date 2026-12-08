import { describe, expect, it } from "vitest";
import { diaSemana, fechaCorta, fechaEnZona, hoyEn, sumarDias } from "./fechas";

describe("hoyEn", () => {
  it("devuelve la fecha civil en la zona indicada", () => {
    expect(hoyEn("America/Bogota", new Date("2026-12-08T04:30:00Z"))).toBe(
      "2026-12-07",
    );
    expect(hoyEn("America/Bogota", new Date("2026-12-08T05:00:00Z"))).toBe(
      "2026-12-08",
    );
  });
});

describe("fechaCorta", () => {
  it("usa hoy, mañana y ayer para días adyacentes", () => {
    expect(fechaCorta("2026-12-08", "2026-12-08")).toBe("hoy");
    expect(fechaCorta("2026-12-09", "2026-12-08")).toBe("mañana");
    expect(fechaCorta("2026-12-07", "2026-12-08")).toBe("ayer");
  });

  it("formatea otras fechas como día y mes corto en español", () => {
    expect(fechaCorta("2026-12-20", "2026-12-08")).toBe("20 dic");
  });
});

describe("diaSemana", () => {
  it("devuelve el día de la semana en español", () => {
    expect(diaSemana("2026-12-07")).toBe("lunes");
  });
});

describe("fechaEnZona", () => {
  it("convierte un timestamptz UTC a la fecha civil de la zona", () => {
    expect(fechaEnZona("2026-12-09T03:30:00Z", "America/Bogota")).toBe("2026-12-08");
    expect(fechaEnZona("2026-12-09T05:00:00Z", "America/Bogota")).toBe("2026-12-09");
  });
});

describe("sumarDias", () => {
  it("suma y resta días cruzando mes y año", () => {
    expect(sumarDias("2026-12-30", 3)).toBe("2027-01-02");
    expect(sumarDias("2026-12-08", -8)).toBe("2026-11-30");
  });
});
