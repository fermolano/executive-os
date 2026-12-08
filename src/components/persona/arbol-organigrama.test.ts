import { describe, expect, it } from "vitest";
import { construirArbol } from "./arbol";

const fila = (id: string, nombre: string, jefe_id: string | null) => ({ id, nombre, cargo: "", jefe_id });

describe("construirArbol", () => {
  it("arma yo → [José → [Sofía → [María]], Ana] con hijos ordenados por nombre", () => {
    const filas = [
      fila("yo", "Yo", null),
      fila("jose", "José", "yo"),
      fila("maria", "María", "sofia"),
      fila("ana", "Ana", "yo"),
      fila("sofia", "Sofía", "jose"),
    ];
    const arbol = construirArbol(filas, "yo");
    expect(arbol.map((n) => n.nombre)).toEqual(["Ana", "José"]);
    const jose = arbol[1];
    expect(jose.hijos.map((n) => n.nombre)).toEqual(["Sofía"]);
    expect(jose.hijos[0].hijos.map((n) => n.nombre)).toEqual(["María"]);
    expect(arbol[0].hijos).toEqual([]);
  });

  it("ignora sin error un nodo huérfano (jefe inexistente)", () => {
    const filas = [fila("yo", "Yo", null), fila("ana", "Ana", "yo"), fila("zoe", "Zoe", "fantasma")];
    expect(construirArbol(filas, "yo").map((n) => n.nombre)).toEqual(["Ana"]);
  });

  it("no se cuelga con un ciclo ajeno a la raíz", () => {
    const filas = [fila("yo", "Yo", null), fila("a", "A", "b"), fila("b", "B", "a")];
    expect(construirArbol(filas, "yo")).toEqual([]);
  });

  it("ordena sin distinguir acentos ni mayúsculas", () => {
    const filas = [fila("yo", "Yo", null), fila("1", "Álvaro", "yo"), fila("2", "beatriz", "yo"), fila("3", "Carlos", "yo")];
    expect(construirArbol(filas, "yo").map((n) => n.nombre)).toEqual(["Álvaro", "beatriz", "Carlos"]);
  });
});
