import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cabecerasSeguridad } from "./cabeceras";

const URL_ENV = "NEXT_PUBLIC_SUPABASE_URL";
let previo: string | undefined;
beforeEach(() => {
  previo = process.env[URL_ENV];
  process.env[URL_ENV] = "https://abcdefgh.supabase.co";
});
afterEach(() => {
  if (previo === undefined) delete process.env[URL_ENV];
  else process.env[URL_ENV] = previo;
});

const valor = (clave: string) =>
  cabecerasSeguridad().find((c) => c.key === clave)?.value;

describe("cabecerasSeguridad", () => {
  it("incluye las cabeceras simples", () => {
    expect(valor("X-Frame-Options")).toBe("DENY");
    expect(valor("X-Content-Type-Options")).toBe("nosniff");
    expect(valor("Referrer-Policy")).toBe("no-referrer");
  });
  it("la CSP bloquea frames y objetos", () => {
    const csp = valor("Content-Security-Policy") ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
  it("connect-src incluye Supabase por https y wss", () => {
    const csp = valor("Content-Security-Policy") ?? "";
    const connect = csp.split(";").map((s) => s.trim()).find((s) => s.startsWith("connect-src")) ?? "";
    expect(connect).toContain("'self'");
    expect(connect).toContain("https://abcdefgh.supabase.co");
    expect(connect).toContain("wss://abcdefgh.supabase.co");
  });
  it("img-src permite data: y blob: para el QR", () => {
    const csp = valor("Content-Security-Policy") ?? "";
    expect(csp).toMatch(/img-src [^;]*data:[^;]*blob:/);
  });
  it("sin NEXT_PUBLIC_SUPABASE_URL no lanza y omite el origen", () => {
    delete process.env[URL_ENV];
    const csp = cabecerasSeguridad().find((c) => c.key === "Content-Security-Policy")?.value ?? "";
    expect(csp).toContain("connect-src 'self'");
    expect(csp).not.toContain("supabase");
  });
});
