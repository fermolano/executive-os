import { describe, expect, it } from "vitest";
import type { LlmProvider } from "@/lib/ai/proveedor";
import { resolverConsulta, type Coincidencia } from "./consulta";

function persona(id: string, nombre: string, relevancia: number): Coincidencia {
  return { id, nombre, apodos_descriptores: "", cargo: "", area: "", jefe_id: null, relevancia };
}

function llmFalso(raw: unknown | Error): Pick<LlmProvider, "resolverConsulta"> {
  return {
    async resolverConsulta() {
      if (raw instanceof Error) throw raw;
      return { raw };
    },
  };
}

function buscarFalso(filas: Coincidencia[]) {
  const llamadas: string[] = [];
  return {
    llamadas,
    buscar: async (texto: string) => {
      llamadas.push(texto);
      return filas;
    },
  };
}

describe("resolverConsulta", () => {
  it("persona_operativa con un único candidato con relevancia >= 0,5 devuelve la ficha", async () => {
    const b = buscarFalso([persona("p1", "José Pérez", 0.8)]);
    const r = await resolverConsulta("¿qué tengo con José?", {
      llm: llmFalso({ intencion: "persona_operativa", persona_texto: "José" }),
      buscar: b.buscar,
    });
    expect(r).toEqual({ tipo: "ficha", personaId: "p1" });
    expect(b.llamadas).toEqual(["José"]);
  });

  it("devuelve la ficha si el mejor supera al segundo por 0,1 o más", async () => {
    const b = buscarFalso([persona("p1", "José Pérez", 0.9), persona("p2", "José Ruiz", 0.5)]);
    const r = await resolverConsulta("José", { llm: llmFalso({ intencion: "persona_operativa", persona_texto: "José" }), buscar: b.buscar });
    expect(r).toEqual({ tipo: "ficha", personaId: "p1" });
  });

  it("dos candidatos a menos de 0,1 entre sí devuelven candidatos", async () => {
    const b = buscarFalso([persona("p1", "José Pérez", 0.62), persona("p2", "José Ruiz", 0.58)]);
    const r = await resolverConsulta("José", { llm: llmFalso({ intencion: "persona_operativa", persona_texto: "José" }), buscar: b.buscar });
    expect(r.tipo).toBe("candidatos");
    if (r.tipo === "candidatos") expect(r.candidatos.map((c) => c.id)).toEqual(["p1", "p2"]);
  });

  it("un único candidato con relevancia < 0,5 devuelve candidatos", async () => {
    const b = buscarFalso([persona("p1", "María", 0.35)]);
    const r = await resolverConsulta("café", { llm: llmFalso({ intencion: "buscar_persona", persona_texto: "café" }), buscar: b.buscar });
    expect(r.tipo).toBe("candidatos");
  });

  it("sin coincidencias devuelve candidatos vacíos", async () => {
    const r = await resolverConsulta("nadie", {
      llm: llmFalso({ intencion: "buscar_persona", persona_texto: "nadie" }),
      buscar: buscarFalso([]).buscar,
    });
    expect(r).toEqual({ tipo: "candidatos", candidatos: [] });
  });

  it("no_soportada devuelve el mensaje fijo y no busca", async () => {
    const b = buscarFalso([persona("p1", "José", 0.9)]);
    const r = await resolverConsulta("¿cuánto vendimos?", {
      llm: llmFalso({ intencion: "no_soportada", persona_texto: "" }),
      buscar: b.buscar,
    });
    expect(r).toEqual({
      tipo: "no_soportada",
      mensaje: "Por ahora puedo responder sobre personas: prueba «¿qué tengo con José?»",
    });
    expect(b.llamadas).toEqual([]);
  });

  it("una respuesta inválida del LLM se trata como buscar_persona con el texto completo", async () => {
    const b = buscarFalso([persona("p1", "María", 0.7)]);
    const r = await resolverConsulta("la señora del café", { llm: llmFalso({ basura: true }), buscar: b.buscar });
    expect(b.llamadas).toEqual(["la señora del café"]);
    expect(r).toEqual({ tipo: "ficha", personaId: "p1" });
  });

  it("si el proveedor falla (clave ausente, 429) hace la misma búsqueda con el texto completo", async () => {
    const b = buscarFalso([persona("p1", "María", 0.7)]);
    const r = await resolverConsulta("la señora del café", { llm: llmFalso(new Error("gemini_error 429")), buscar: b.buscar });
    expect(b.llamadas).toEqual(["la señora del café"]);
    expect(r.tipo).toBe("ficha");
  });

  it("acepta la salida como texto JSON y usa el texto completo si persona_texto viene vacío", async () => {
    const b = buscarFalso([persona("p1", "José", 0.9)]);
    await resolverConsulta("José", {
      llm: llmFalso(JSON.stringify({ intencion: "persona_operativa", persona_texto: "  " })),
      buscar: b.buscar,
    });
    expect(b.llamadas).toEqual(["José"]);
  });
});
