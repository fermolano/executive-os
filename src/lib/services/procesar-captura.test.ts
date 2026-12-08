import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import type { LlmProvider } from "@/lib/ai/proveedor";
import { procesarCaptura, siguienteEstado } from "./procesar-captura";

type Fila = Record<string, unknown>;
type Llamada = { tabla: string; op: "select" | "update"; filtros: [string, unknown][] };

function dbFalsa(datos: Record<string, Fila[]>) {
  const llamadas: Llamada[] = [];
  const db = {
    from(tabla: string) {
      const llamada: Llamada = { tabla, op: "select", filtros: [] };
      let patch: Fila | null = null;
      const filas = () =>
        (datos[tabla] ?? []).filter((f) => llamada.filtros.every(([c, v]) => (v && typeof v === "object" && "in" in v ? (v.in as unknown[]).includes(f[c]) : f[c] === v)));
      const ejecutar = () => {
        llamadas.push(llamada);
        if (llamada.op === "update") {
          for (const f of filas()) Object.assign(f, patch);
          return { data: null, error: null };
        }
        return { data: filas(), error: null };
      };
      const b: Record<string, unknown> = {
        select: () => b,
        update: (p: Fila) => {
          llamada.op = "update";
          patch = p;
          return b;
        },
        eq: (c: string, v: unknown) => {
          llamada.filtros.push([c, v]);
          return b;
        },
        in: (c: string, v: unknown[]) => {
          llamada.filtros.push([c, { in: v }]);
          return b;
        },
        order: () => b,
        limit: () => b,
        maybeSingle: () => {
          const r = ejecutar();
          return Promise.resolve({ data: (r.data as Fila[] | null)?.[0] ?? null, error: null });
        },
        then: (res: (v: unknown) => unknown) => Promise.resolve(ejecutar()).then(res),
      };
      return b;
    },
  };
  return { db: db as unknown as SupabaseClient<Database>, llamadas };
}

const TEXTO = "TEXTO-SECRETO: pedirle a Ana el informe el viernes";

function escenario() {
  const datos = {
    capturas: [{ id: "c-1", user_id: "u-1", estado: "procesando", texto_original: TEXTO } as Fila],
    ajustes_usuario: [{ user_id: "u-1", zona_horaria: "America/Bogota" } as Fila],
    personas: [
      { id: "p-1", user_id: "u-1", nombre: "Ana Ruiz", apodos_descriptores: "", cargo: "", area: "", jefe_id: null, es_yo: false, activo: true },
      { id: "p-9", user_id: "u-2", nombre: "Otro Usuario", apodos_descriptores: "", cargo: "", area: "", jefe_id: null, es_yo: false, activo: true },
    ] as Fila[],
  };
  return { datos, ...dbFalsa(datos) };
}

const valida = {
  acciones: [
    { tipo: "pendiente", titulo: "Pedir informe", notas: "", prioridad: "Media", fecha_limite: "2026-12-11", persona: { id: "p-1" } },
  ],
  resumen: "Un pendiente",
};

const llmOk: Pick<LlmProvider, "clasificarCaptura"> = {
  clasificarCaptura: async () => ({ raw: valida, modelo: "m-test", tokensEntrada: 100, tokensSalida: 20 }),
};

describe("siguienteEstado", () => {
  it("resultado ok pasa a pendiente_aprobacion con la propuesta", () => {
    const patch = siguienteEstado({
      ok: true,
      propuesta: { ...valida, descartadas: [] } as never,
      modelo: "m",
      tokensEntrada: 1,
      tokensSalida: 2,
    });
    expect(patch.estado).toBe("pendiente_aprobacion");
    expect(patch.propuesta_json).toBeTruthy();
    expect(patch.error_detalle).toBeNull();
  });

  it("resultado con error pasa a error con categoría y mensaje", () => {
    const patch = siguienteEstado({ ok: false, categoria: "validacion", mensaje: "falla" });
    expect(patch.estado).toBe("error");
    expect(patch.error_detalle).toBe("validacion: falla");
  });
});

describe("procesarCaptura", () => {
  it("deja la captura en pendiente_aprobacion con propuesta, modelo y tokens", async () => {
    const e = escenario();
    await procesarCaptura("c-1", { db: e.db, llm: llmOk, userId: "u-1", ahora: new Date("2026-12-08T15:00:00Z") });
    const c = e.datos.capturas[0];
    expect(c.estado).toBe("pendiente_aprobacion");
    expect(c.propuesta_json).toBeTruthy();
    expect(c.modelo).toBe("m-test");
    expect(c.tokens_entrada).toBe(100);
    expect(c.tokens_salida).toBe(20);
  });

  it("si el provider lanza, deja estado error sin texto ni detalle del error y conserva el texto", async () => {
    const e = escenario();
    const llm: Pick<LlmProvider, "clasificarCaptura"> = {
      clasificarCaptura: async () => {
        throw new Error(`falló con ${TEXTO}`);
      },
    };
    await procesarCaptura("c-1", { db: e.db, llm, userId: "u-1" });
    const c = e.datos.capturas[0];
    expect(c.estado).toBe("error");
    expect(c.error_detalle).toMatch(/^llm_error: /);
    expect(String(c.error_detalle)).not.toContain("SECRETO");
    expect(c.texto_original).toBe(TEXTO);
  });

  it("salida inválida del LLM deja error validacion sin volcar la salida", async () => {
    const e = escenario();
    const llm: Pick<LlmProvider, "clasificarCaptura"> = {
      clasificarCaptura: async () => ({ raw: { acciones: "SALIDA-RARA", resumen: 1 }, modelo: "m", tokensEntrada: 1, tokensSalida: 1 }),
    };
    await procesarCaptura("c-1", { db: e.db, llm, userId: "u-1" });
    const c = e.datos.capturas[0];
    expect(c.estado).toBe("error");
    expect(c.error_detalle).toMatch(/^validacion: /);
    expect(String(c.error_detalle)).not.toContain("SALIDA-RARA");
  });

  it("texto no JSON deja error json_invalido", async () => {
    const e = escenario();
    const llm: Pick<LlmProvider, "clasificarCaptura"> = {
      clasificarCaptura: async () => ({ raw: "no es json", modelo: "m", tokensEntrada: 1, tokensSalida: 1 }),
    };
    await procesarCaptura("c-1", { db: e.db, llm, userId: "u-1" });
    expect(e.datos.capturas[0].error_detalle).toMatch(/^json_invalido: /);
  });

  it("filtra todas las consultas por user_id y no ve personas de otro usuario", async () => {
    const e = escenario();
    let vistas: string[] = [];
    const llm: Pick<LlmProvider, "clasificarCaptura"> = {
      clasificarCaptura: async ({ system, user }) => {
        vistas = [system, user];
        return { raw: valida, modelo: "m", tokensEntrada: 1, tokensSalida: 1 };
      },
    };
    await procesarCaptura("c-1", { db: e.db, llm, userId: "u-1" });
    for (const l of e.llamadas) {
      expect(l.filtros.some(([c, v]) => c === "user_id" && v === "u-1")).toBe(true);
    }
    expect(vistas.join("")).toContain("Ana Ruiz");
    expect(vistas.join("")).not.toContain("Otro Usuario");
  });

  it("no procesa una captura de otro usuario", async () => {
    const e = escenario();
    let llamado = false;
    const llm: Pick<LlmProvider, "clasificarCaptura"> = {
      clasificarCaptura: async () => {
        llamado = true;
        return { raw: valida, modelo: "m", tokensEntrada: 1, tokensSalida: 1 };
      },
    };
    await procesarCaptura("c-1", { db: e.db, llm, userId: "u-2" });
    expect(llamado).toBe(false);
    expect(e.datos.capturas[0].estado).toBe("procesando");
  });

  it("no reprocesa una captura ya aplicada", async () => {
    const e = escenario();
    e.datos.capturas[0].estado = "aplicada";
    let llamado = false;
    await procesarCaptura("c-1", {
      db: e.db,
      llm: { clasificarCaptura: async () => ((llamado = true), (await llmOk.clasificarCaptura({ system: "", user: "" }))) },
      userId: "u-1",
    });
    expect(llamado).toBe(false);
    expect(e.datos.capturas[0].estado).toBe("aplicada");
  });
});
