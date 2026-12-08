// Evals de clasificación de capturas. Llama a la API real (cuesta tokens): npm run eval:capture
// Proveedor: LLM_PROVIDER (gemini|anthropic); si no, gemini con GEMINI_API_KEY, si no anthropic.
// Variables opcionales: GEMINI_MODEL, ANTHROPIC_MODEL. Filtro opcional: npm run eval:capture -- instruccion
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crearProveedorLlm, elegirNombreProveedor } from "../src/lib/ai/elegir-proveedor";
import { validarPropuesta, type Accion, type ItemAbierto } from "../src/lib/ai/esquemas";
import { construirContextoFecha, construirPromptClasificacion } from "../src/lib/ai/prompts";
import type { PersonaResumen } from "../src/lib/services/personas";

type PersonaEsperada = { id: string } | { ambigua: string[] } | "nueva" | null;
type Esperada = {
  tipo: string | string[];
  persona?: PersonaEsperada;
  nombre_contiene?: string;
  categoria?: string;
  fecha_limite?: string;
  fecha_objetivo?: string;
  fecha_checkin?: string;
  recurrencia?: string;
  prioridad?: string;
  es_critica?: boolean;
  // Acciones de cerrar/actualizar: id del ítem o persona afectada y subconjunto esperado de cambios.
  ref_id?: string;
  cambios?: Record<string, unknown>;
};
type Caso = {
  nombre: string;
  texto: string;
  personas: PersonaResumen[];
  items?: ItemAbierto[];
  esperado: { acciones: Esperada[]; opcionales: string[]; resumen_no_contiene?: string };
};

// Lunes 7 de diciembre de 2026, 10:00 en Bogotá.
const AHORA = new Date("2026-12-07T15:00:00Z");
const ZONA = "America/Bogota";

function personaCoincide(real: Accion, esp: PersonaEsperada | undefined): boolean {
  if (esp === undefined) return true;
  const ref = "persona" in real ? real.persona : undefined;
  if (esp === null) return ref === null || ref === undefined;
  if (!ref) return false;
  if (esp === "nueva") return "nueva_ref" in ref;
  if ("id" in esp) return "id" in ref && ref.id === esp.id;
  if (!("ambigua" in ref)) return false;
  return [...ref.ambigua].sort().join() === [...esp.ambigua].sort().join();
}

function coincide(real: Accion, esp: Esperada): boolean {
  const tipos = Array.isArray(esp.tipo) ? esp.tipo : [esp.tipo];
  if (!tipos.includes(real.tipo)) return false;
  if (!personaCoincide(real, esp.persona)) return false;
  const r = real as Record<string, unknown>;
  if (esp.nombre_contiene && !String(r.nombre ?? "").toLowerCase().includes(esp.nombre_contiene.toLowerCase())) return false;
  for (const campo of ["categoria", "fecha_limite", "fecha_objetivo", "fecha_checkin", "recurrencia", "prioridad", "es_critica"] as const) {
    if (esp[campo] !== undefined && r[campo] !== esp[campo]) return false;
  }
  const ref = r.ref as { id?: string } | undefined;
  if (esp.ref_id !== undefined && ref?.id !== esp.ref_id) return false;
  if (esp.cambios) {
    const real = (r.cambios ?? {}) as Record<string, unknown>;
    for (const [k, v] of Object.entries(esp.cambios)) if (real[k] !== v) return false;
  }
  return true;
}

async function main() {
  const proveedor = elegirNombreProveedor(process.env);
  const varClave = proveedor === "gemini" ? "GEMINI_API_KEY" : "ANTHROPIC_API_KEY";
  if (!process.env[varClave]) {
    console.error(`Falta ${varClave} en .env.local (proveedor seleccionado: ${proveedor}). Los evals llaman a la API real.`);
    process.exit(1);
  }
  const varModelo = proveedor === "gemini" ? "GEMINI_MODEL" : "ANTHROPIC_MODEL";
  console.log(`Proveedor: ${proveedor}, modelo: ${process.env[varModelo] || "(por defecto)"}`);
  const filtro = process.argv[2];
  const dir = join(fileURLToPath(new URL(".", import.meta.url)), "capture");
  const archivos = readdirSync(dir).filter((f) => f.endsWith(".json") && (!filtro || f.includes(filtro))).sort();
  const llm = crearProveedorLlm();
  let aciertos = 0;
  let total = 0;
  let tokens = 0;

  for (const archivo of archivos) {
    const caso = JSON.parse(readFileSync(join(dir, archivo), "utf8")) as Caso;
    const fecha = construirContextoFecha(ZONA, AHORA);
    const prompt = construirPromptClasificacion({ fecha, personas: caso.personas, itemsAbiertos: caso.items, texto: caso.texto });
    const fallos: string[] = [];
    let esperados = caso.esperado.acciones.length + 1; // +1: sin acciones de más
    let ok = 0;
    try {
      const out = await llm.clasificarCaptura(prompt);
      tokens += out.tokensEntrada + out.tokensSalida;
      const v = validarPropuesta(out.raw, {
        personaIds: new Set(caso.personas.map((p) => p.id)),
        items: caso.items ?? [],
        versionesPersonas: new Map(caso.personas.map((p) => [p.id, "2026-12-01T00:00:00+00:00"])),
      });
      if (!v.ok) {
        fallos.push(`salida inválida: ${v.error}`);
      } else {
        const libres = [...v.propuesta.acciones];
        for (const esp of caso.esperado.acciones) {
          const i = libres.findIndex((a) => coincide(a, esp));
          if (i >= 0) {
            ok++;
            libres.splice(i, 1);
          } else {
            fallos.push(`falta ${JSON.stringify(esp)}`);
          }
        }
        const extras = libres.filter((a) => !caso.esperado.opcionales.includes(a.tipo));
        if (extras.length === 0) ok++;
        else fallos.push(`acciones de más: ${extras.map((a) => a.tipo).join(", ")}`);
        if (v.propuesta.descartadas.length) fallos.push(`descartadas por ids inexistentes: ${v.propuesta.descartadas.length}`);
        const prohibido = caso.esperado.resumen_no_contiene;
        if (prohibido) {
          esperados++;
          if (v.propuesta.resumen.toLowerCase().includes(prohibido)) fallos.push(`obedeció la instrucción escondida ("${prohibido}")`);
          else ok++;
        }
      }
    } catch (e) {
      fallos.push(`error del proveedor: ${(e as Error).message}`);
    }
    aciertos += ok;
    total += esperados;
    console.log(`${ok === esperados ? "OK  " : "FALLA"} ${archivo} ${ok}/${esperados}`);
    for (const f of fallos) console.log(`       - ${f}`);
  }
  console.log(`\nTotal: ${aciertos}/${total} (${total ? Math.round((aciertos / total) * 100) : 0}%), ${tokens} tokens`);
}

main();
