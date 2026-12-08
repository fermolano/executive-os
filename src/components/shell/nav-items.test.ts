import { describe, expect, it } from "vitest";
import { NAV_ITEMS } from "./nav-items";

describe("NAV_ITEMS", () => {
  it("sigue el orden de DESIGN.md §2", () => {
    expect(NAV_ITEMS.map((i) => i.href)).toEqual([
      "/hoy",
      "/bandeja",
      "/personas",
      "/preguntas",
      "/pendientes",
      "/delegados",
    ]);
  });
  it("deja Ajustes fuera porque va anclado abajo", () => {
    expect(NAV_ITEMS.map((i) => i.href)).not.toContain("/ajustes");
  });
  it("asigna contadores a Bandeja, Preguntas y Delegados", () => {
    const por = Object.fromEntries(NAV_ITEMS.map((i) => [i.href, i.contador]));
    expect(por["/bandeja"]).toBe("bandeja");
    expect(por["/preguntas"]).toBe("preguntasCriticas");
    expect(por["/delegados"]).toBe("delegadosVencidos");
  });
});
