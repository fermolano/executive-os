"use client";

import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { buscarPersonasAccion } from "@/app/(app)/personas/actions";
import { CATEGORIAS, type PersonaDirectorio } from "@/lib/services/personas";
import { cn } from "@/lib/utils";
import { FilaPersona } from "./fila-persona";

const CAMPO =
  "h-10 rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-[--brand]";

export function Directorio({ personas }: { personas: PersonaDirectorio[] }) {
  const [texto, setTexto] = useState("");
  const [categoria, setCategoria] = useState("");
  const [area, setArea] = useState("");
  const [resultado, setResultado] = useState<{ ids: string[] | null; error: boolean }>({ ids: null, error: false });
  const ultimaConsulta = useRef(0);
  const buscando = texto.trim().length > 0;
  // Sin texto se ignora el último resultado; con texto se conserva el anterior hasta que llegue el nuevo.
  const ranking = buscando ? resultado.ids : null;
  const errorBusqueda = buscando && resultado.error;

  // Búsqueda con debounce de 250 ms; las respuestas tardías de una consulta vieja se descartan.
  useEffect(() => {
    const t = texto.trim();
    const consulta = ++ultimaConsulta.current;
    if (!t) return;
    const temporizador = setTimeout(async () => {
      const r = await buscarPersonasAccion(t);
      if (consulta !== ultimaConsulta.current) return;
      setResultado(r.ok ? { ids: r.ids, error: false } : { ids: null, error: true });
    }, 250);
    return () => clearTimeout(temporizador);
  }, [texto]);

  const areas = useMemo(
    () => [...new Set(personas.map((p) => p.area).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [personas],
  );

  const visibles = useMemo(() => {
    let lista = personas;
    if (ranking) {
      const orden = new Map(ranking.map((id, i) => [id, i]));
      lista = lista.filter((p) => orden.has(p.id)).sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0));
    }
    return lista.filter((p) => (!categoria || p.categoria === categoria) && (!area || p.area === area));
  }, [personas, ranking, categoria, area]);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-60 flex-1 flex-col gap-1.5 text-sm font-medium text-ink-primary">
          Buscar
          <span className="relative">
            <Search size={16} strokeWidth={1.75} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Nombre, cargo o un rasgo (señora del café)"
              className={cn(CAMPO, "w-full pl-9 font-normal")}
            />
          </span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
          Categoría
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={CAMPO}>
            <option value="">Todas</option>
            {CATEGORIAS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
          Área
          <select value={area} onChange={(e) => setArea(e.target.value)} className={CAMPO}>
            <option value="">Todas</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p aria-live="polite" className="mt-4 text-xs text-ink-secondary tabular-nums">
        {errorBusqueda
          ? "No se pudo buscar. Inténtalo de nuevo."
          : `${visibles.length} ${visibles.length === 1 ? "persona" : "personas"}`}
      </p>

      {visibles.length === 0 ? (
        <p className="mt-6 max-w-md text-sm text-ink-secondary">
          {personas.length === 0
            ? "Aún no hay personas. Importa el organigrama en CSV o captura la primera dictando."
            : buscando
              ? "Nadie coincide con esa búsqueda. Prueba con otro nombre o un rasgo distinto."
              : "Nadie coincide con esos filtros. Quita alguno para ver más personas."}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border-subtle">
          {visibles.map((p) => (
            <FilaPersona key={p.id} persona={p} />
          ))}
        </ul>
      )}
    </div>
  );
}
