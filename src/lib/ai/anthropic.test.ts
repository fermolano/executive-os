import { describe, expect, it } from "vitest";
import { MAX_REINTENTOS, PRESUPUESTO_MAX_MS, TIMEOUT_MS } from "./anthropic";

describe("presupuesto de tiempo del LLM", () => {
  it("timeout x (reintentos + 1) queda bajo el presupuesto (maxDuration de la ruta es 60 s)", () => {
    expect(TIMEOUT_MS * (MAX_REINTENTOS + 1)).toBeLessThan(PRESUPUESTO_MAX_MS);
    expect(PRESUPUESTO_MAX_MS).toBeLessThan(60_000);
  });
});
