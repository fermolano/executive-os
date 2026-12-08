import { describe, expect, it } from "vitest";
import { decidirAcceso, esRutaPublica } from "./rutas";

describe("esRutaPublica", () => {
  it("permite login, agente y cron", () => {
    expect(esRutaPublica("/login")).toBe(true);
    expect(esRutaPublica("/login/mfa")).toBe(true);
    expect(esRutaPublica("/api/agent/capture")).toBe(true);
    expect(esRutaPublica("/api/cron/briefing-email")).toBe(true);
    expect(esRutaPublica("/manifest.webmanifest")).toBe(true);
  });
  it("protege el resto", () => {
    expect(esRutaPublica("/hoy")).toBe(false);
    expect(esRutaPublica("/loginx")).toBe(false);
    expect(esRutaPublica("/api/agentx")).toBe(false);
  });
});

describe("decidirAcceso", () => {
  it("sin sesión va a login", () => {
    expect(decidirAcceso("/hoy", { aal: null, tieneFactor: false })).toBe("login");
  });
  it("aal1 sin factor enrola", () => {
    expect(decidirAcceso("/hoy", { aal: "aal1", tieneFactor: false })).toBe("mfa-enrolar");
  });
  it("aal1 con factor verifica", () => {
    expect(decidirAcceso("/hoy", { aal: "aal1", tieneFactor: true })).toBe("mfa-verificar");
  });
  it("aal2 permite", () => {
    expect(decidirAcceso("/hoy", { aal: "aal2", tieneFactor: true })).toBe("permitir");
  });
  it("aal1 puede estar en /login/mfa", () => {
    expect(decidirAcceso("/login/mfa", { aal: "aal1", tieneFactor: true })).toBe("permitir");
  });
  it("rutas públicas de API se permiten sin sesión", () => {
    expect(decidirAcceso("/api/cron/x", { aal: null, tieneFactor: false })).toBe("permitir");
  });
  it("aal2 en /login va a /hoy", () => {
    expect(decidirAcceso("/login", { aal: "aal2", tieneFactor: true })).toBe("hoy");
  });
});
