import { describe, expect, it } from "vitest";
import { iniciales } from "./fila-persona";

describe("iniciales", () => {
  it("toma primera y última palabra", () => {
    expect(iniciales("Ana María Ruiz")).toBe("AR");
  });
  it("ignora tokens que no empiezan con letra", () => {
    expect(iniciales("Andrés Salgado (demo)")).toBe("AS");
    expect(iniciales("Ana - 2 Ruiz")).toBe("AR");
  });
  it("un solo nombre da una inicial", () => {
    expect(iniciales("Sofía")).toBe("S");
  });
  it("respeta acentos y mayúsculas", () => {
    expect(iniciales("álvaro ñúñez")).toBe("ÁÑ");
  });
  it("sin letras devuelve ?", () => {
    expect(iniciales("(demo)")).toBe("?");
    expect(iniciales("   ")).toBe("?");
  });
});
