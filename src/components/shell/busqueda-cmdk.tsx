"use client";

import { Command } from "cmdk";
import { CircleHelp, ListChecks, Plus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { buscarGlobalAccion } from "@/app/(app)/hoy/actions";
import { EVENTO_CAPTURAR } from "@/components/captura/caja-captura";
import type { ResultadosBusqueda } from "@/lib/services/busqueda";
import { escribiendo } from "@/lib/teclado";
import { cn } from "@/lib/utils";

export const EVENTO_BUSCAR = "eos:buscar";

const VACIO: ResultadosBusqueda = { personas: [], preguntas: [], delegados: [] };
const ITEM =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm text-ink-primary data-[selected=true]:bg-brand-soft";
const GRUPO = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-ink-secondary";

// ⌘K / Ctrl+K y "/" abren la búsqueda (no mientras se escribe en un campo). También el evento eos:buscar.
export function BusquedaCmdk() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [res, setRes] = useState<ResultadosBusqueda>(VACIO);
  const [cargando, setCargando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const secuencia = useRef(0);

  useEffect(() => {
    const abrir = () => setAbierto(true);
    const alTecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || escribiendo(e.target)) return;
      const cmdK = (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k";
      const barra = e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector("dialog[open]");
      if (cmdK || barra) {
        e.preventDefault();
        setAbierto(true);
      }
    };
    window.addEventListener("keydown", alTecla);
    window.addEventListener(EVENTO_BUSCAR, abrir);
    return () => {
      window.removeEventListener("keydown", alTecla);
      window.removeEventListener(EVENTO_BUSCAR, abrir);
    };
  }, []);

  // Debounce + descarte de respuestas viejas.
  useEffect(() => {
    const t = texto.trim();
    const mia = ++secuencia.current;
    if (!t) return; // el vaciado lo hace cambiarTexto
    const id = setTimeout(async () => {
      const r = await buscarGlobalAccion(t);
      if (mia !== secuencia.current) return;
      setCargando(false);
      setFallo(!r.ok);
      setRes(r.ok ? r.resultados : VACIO);
    }, 200);
    return () => clearTimeout(id);
  }, [texto]);

  const cambiarTexto = useCallback((v: string) => {
    setTexto(v);
    setCargando(v.trim() !== "");
    if (!v.trim()) {
      setRes(VACIO);
      setFallo(false);
    }
  }, []);

  const cerrar = useCallback(() => {
    setAbierto(false);
    cambiarTexto("");
  }, [cambiarTexto]);

  const ir = (href: string) => {
    cerrar();
    router.push(href);
  };

  const hayResultados = res.personas.length + res.preguntas.length + res.delegados.length > 0;

  return (
    <Command.Dialog
      open={abierto}
      onOpenChange={(o) => (o ? setAbierto(true) : cerrar())}
      shouldFilter={false}
      label="Buscar"
      overlayClassName="fixed inset-0 z-50 bg-black/40"
      contentClassName="fixed left-1/2 top-[15vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl bg-bg-surface shadow-[0_4px_12px_rgba(15,23,42,0.08)]"
    >
      <Command.Input
        value={texto}
        onValueChange={cambiarTexto}
        placeholder="Buscar personas, preguntas, delegados…"
        className="h-12 w-full border-b border-border-subtle bg-transparent px-4 text-sm outline-none placeholder:text-ink-muted"
      />
      <Command.List className="max-h-[60vh] overflow-y-auto p-2">
        <Command.Group heading="Acciones" className={GRUPO}>
          <Command.Item
            value="anotar capturar"
            onSelect={() => {
              cerrar();
              // Espera a que el diálogo de búsqueda se cierre para no pelear por el foco.
              setTimeout(() => window.dispatchEvent(new Event(EVENTO_CAPTURAR)), 50);
            }}
            className={ITEM}
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden /> Anotar
          </Command.Item>
        </Command.Group>
        {texto.trim() && !cargando && !hayResultados && (
          <p className="px-3 py-4 text-sm text-ink-secondary">
            {fallo ? "No se pudo buscar. Inténtalo de nuevo." : "Sin resultados. Prueba con otro nombre o palabra."}
          </p>
        )}
        {res.personas.length > 0 && (
          <Command.Group heading="Personas" className={GRUPO}>
            {res.personas.map((p) => (
              <Command.Item key={p.id} value={`persona-${p.id}`} onSelect={() => ir(`/personas/${p.id}`)} className={ITEM}>
                <Users size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-ink-secondary" />
                <span className="min-w-0 truncate">{p.nombre}</span>
                {(p.cargo || p.area) && (
                  <span className="flex min-w-0 items-center gap-2 text-[13px] text-ink-muted">
                    {p.cargo && <span className="truncate">{p.cargo}</span>}
                    {p.area && <span className="shrink-0 rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-medium">{p.area}</span>}
                  </span>
                )}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {res.preguntas.length > 0 && (
          <Command.Group heading="Preguntas" className={GRUPO}>
            {res.preguntas.map((q) => (
              <Command.Item key={q.id} value={`pregunta-${q.id}`} onSelect={() => ir("/preguntas")} className={ITEM}>
                <CircleHelp size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-ink-secondary" />
                <span className="min-w-0 flex-1 truncate">{q.texto}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {res.delegados.length > 0 && (
          <Command.Group heading="Delegados" className={GRUPO}>
            {res.delegados.map((d) => (
              <Command.Item key={d.id} value={`delegado-${d.id}`} onSelect={() => ir("/delegados")} className={ITEM}>
                <ListChecks size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-ink-secondary" />
                <span className="min-w-0 flex-1 truncate">{d.texto}</span>
                {d.responsable && <span className={cn("truncate text-[13px] text-ink-muted")}>{d.responsable}</span>}
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
