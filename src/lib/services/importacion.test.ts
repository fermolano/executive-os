import { describe, expect, it } from "vitest";
import {
  LIMITE_BYTES,
  LIMITE_FILAS,
  normalizarNombre,
  parsearCsv,
  planImport,
  planParaAplicar,
  type FilaCsv,
} from "./importacion";
import type { PersonaResumen } from "./personas";

const ENCABEZADO = "nombre,cargo,area,categoria,reporta_a,cumpleanos_dd_mm,apodos_descriptores,datos_clave,email,telefono";
const csv = (...filas: string[]) => [ENCABEZADO, ...filas].join("\n");

function fila(nombre: string, reporta_a = "", extra: Partial<FilaCsv> = {}): FilaCsv {
  return {
    linea: 2,
    nombre,
    cargo: "",
    area: "",
    categoria: "",
    reporta_a,
    cumpleanos: null,
    apodos_descriptores: "",
    datos_clave: [],
    email: "",
    telefono: "",
    ...extra,
  };
}

function existente(id: string, nombre: string, jefe_id: string | null = null): PersonaResumen {
  return { id, nombre, apodos_descriptores: "", cargo: "", area: "", jefe_id };
}

const YO = "yo-id";

describe("normalizarNombre", () => {
  it("ignora acentos, mayúsculas y espacios repetidos o sobrantes", () => {
    expect(normalizarNombre("José  Ramírez ")).toBe(normalizarNombre("jose ramirez"));
    expect(normalizarNombre("José  Ramírez ")).toBe("jose ramirez");
  });
});

describe("parsearCsv", () => {
  it("convierte cumpleanos_dd_mm en dia y mes", () => {
    const { filas, errores } = parsearCsv(csv("Ana,,,,,09/12,,,,"));
    expect(errores).toEqual([]);
    expect(filas[0].cumpleanos).toEqual({ dia: 9, mes: 12 });
  });

  it("reporta error en la línea de un cumpleaños imposible", () => {
    const { filas, errores } = parsearCsv(csv("Ana,,,,,09/12,,,,", "Beto,,,,,31/04,,,,"));
    expect(filas.map((f) => f.nombre)).toEqual(["Ana"]);
    expect(errores).toHaveLength(1);
    expect(errores[0].linea).toBe(3);
    expect(errores[0].mensaje).toMatch(/cumplea/i);
  });

  it("separa datos_clave por punto y coma", () => {
    const { filas } = parsearCsv(csv('Ana,,,,,,,"le gusta el café; tiene dos hijos",,'));
    expect(filas[0].datos_clave).toEqual(["le gusta el café", "tiene dos hijos"]);
  });

  it("rechaza categoría desconocida, nombre vacío y nombres repetidos", () => {
    const { filas, errores } = parsearCsv(csv("Ana,,,Otra,,,,,,", ",Cargo,,,,,,,,", "Beto,,,,,,,,,", "beto,,,,,,,,,"));
    expect(filas.map((f) => f.nombre)).toEqual(["Beto"]);
    expect(errores.map((e) => e.linea)).toEqual([2, 3, 5]);
  });

  it("rechaza archivos con más de 2000 filas o más de 1 MB", () => {
    const muchas = csv(...Array.from({ length: LIMITE_FILAS + 1 }, (_, i) => `P${i},,,,,,,,,`));
    expect(parsearCsv(muchas).errores[0].mensaje).toMatch(/2\.?000 filas/);
    const grande = "x".repeat(LIMITE_BYTES + 1);
    const r = parsearCsv(grande);
    expect(r.filas).toEqual([]);
    expect(r.errores[0].mensaje).toMatch(/1 MB/);
  });

  it("exige las columnas de la plantilla", () => {
    const r = parsearCsv("nombre,cargo\nAna,CEO");
    expect(r.filas).toEqual([]);
    expect(r.errores[0].mensaje).toMatch(/columnas/i);
  });
});

describe("planImport", () => {
  it("empareja por nombre normalizado y manda a actualizadas", () => {
    const plan = planImport([fila("Jose Ramirez")], [existente("p1", "José Ramírez")], YO);
    expect(plan.nuevas).toEqual([]);
    expect(plan.actualizadas).toHaveLength(1);
    expect(plan.actualizadas[0].id).toBe("p1");
  });

  it("marca ambigua cuando hay dos existentes con el mismo nombre normalizado", () => {
    const plan = planImport(
      [fila("Juan Perez")],
      [existente("a", "Juan Pérez"), existente("b", "Juan Pérez")],
      YO,
    );
    expect(plan.ambiguas).toEqual([{ nombre: "Juan Perez", candidatos: ["a", "b"] }]);
    expect(plan.nuevas).toEqual([]);
    expect(plan.actualizadas).toEqual([]);
  });

  it("reporta_a vacío es yo y '-' es sin jefe", () => {
    const filas = [fila("Ana", ""), fila("Beto", "-")];
    const plan = planImport(filas, [], YO);
    expect(plan.nuevas.map((f) => f.nombre)).toEqual(["Ana", "Beto"]);
    const sql = planParaAplicar(filas, [], YO).personas;
    expect(sql[0]).toMatchObject({ jefe_tipo: "yo", jefe_ref: null });
    expect(sql[1]).toMatchObject({ jefe_tipo: "ninguno", jefe_ref: null });
  });

  it("jefe que no está en el CSV ni en la base va a jefesNoEncontrados", () => {
    const plan = planImport([fila("Ana", "Fantasma Total")], [], YO);
    expect(plan.jefesNoEncontrados).toEqual([{ nombre: "Ana", reporta_a: "Fantasma Total" }]);
  });

  it("persona existente con jefe no encontrado conserva su jefe actual", () => {
    const existentes = [existente("p1", "Ana Gómez", "j1")];
    const filas = [fila("Ana Gomez", "Fantasma"), fila("Nueva", "Fantasma")];
    const plan = planImport(filas, existentes, YO);
    expect(plan.jefesNoEncontrados).toEqual([
      { nombre: "Ana Gomez", reporta_a: "Fantasma", conservaJefe: true },
      { nombre: "Nueva", reporta_a: "Fantasma" },
    ]);
    const sql = planParaAplicar(filas, existentes, YO).personas;
    expect(sql[0]).toMatchObject({ id: "p1", jefe_tipo: "mantener", jefe_ref: null });
    expect(sql[1]).toMatchObject({ id: null, jefe_tipo: "ninguno" });
  });

  it("resuelve jefes dentro del CSV (por clave) y en la base (por id)", () => {
    const filas = [fila("Ana", "beto"), fila("Beto", "José Ramírez")];
    const sql = planParaAplicar(filas, [existente("p1", "José Ramírez")], YO).personas;
    expect(sql[1]).toMatchObject({ jefe_tipo: "id", jefe_ref: "p1" });
    expect(sql[0]).toMatchObject({ jefe_tipo: "clave", jefe_ref: sql[1].clave });
    expect(planImport(filas, [existente("p1", "José Ramírez")], YO).jefesNoEncontrados).toEqual([]);
  });

  it("detecta ciclos A -> B -> A", () => {
    const plan = planImport([fila("A", "B"), fila("B", "A")], [], YO);
    expect(plan.ciclos).toHaveLength(1);
    expect([...plan.ciclos[0]].sort()).toEqual(["A", "B"]);
  });

  it("detecta ciclos que pasan por personas existentes", () => {
    const existentes = [existente("x", "X", "y"), existente("y", "Y", null)];
    // Y (existente) pasa a reportar a X, y X ya reporta a Y.
    const plan = planImport([fila("Y", "X")], existentes, YO);
    expect(plan.ciclos).toHaveLength(1);
  });

  it("un organigrama sin ciclos no los reporta", () => {
    const plan = planImport([fila("A", ""), fila("B", "A"), fila("C", "B")], [], YO);
    expect(plan.ciclos).toEqual([]);
  });
});
