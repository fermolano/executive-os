import { describe, expect, it } from "vitest";
import { elegirNombreProveedor } from "./elegir-proveedor";

describe("elegirNombreProveedor", () => {
  it("LLM_PROVIDER explícito gana", () => {
    expect(elegirNombreProveedor({ LLM_PROVIDER: "anthropic", GEMINI_API_KEY: "k" })).toBe("anthropic");
    expect(elegirNombreProveedor({ LLM_PROVIDER: "gemini" })).toBe("gemini");
  });
  it("sin LLM_PROVIDER: gemini si hay GEMINI_API_KEY", () => {
    expect(elegirNombreProveedor({ GEMINI_API_KEY: "k" })).toBe("gemini");
    expect(elegirNombreProveedor({ LLM_PROVIDER: "", GEMINI_API_KEY: "k" })).toBe("gemini");
  });
  it("sin nada: anthropic; valor inválido se ignora", () => {
    expect(elegirNombreProveedor({})).toBe("anthropic");
    expect(elegirNombreProveedor({ LLM_PROVIDER: "otro" })).toBe("anthropic");
  });
});
