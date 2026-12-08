"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { crearCapturaAccion } from "@/app/(app)/bandeja/actions";
import { consultarAccion, fichaPersonaAccion, type ResultadoConsultaUi } from "@/app/(app)/hoy/actions";
import { BOTON_BLANCO, BOTON_MARCA, FOCO } from "@/components/gestion/estilos";
import { Avatar, CargoArea } from "@/components/persona/fila-persona";
import { MAX_CAPTURA } from "@/lib/services/capturas";
import { cn } from "@/lib/utils";

type Modo = "capturar" | "preguntar";

const MODO_BASE = "h-9 rounded-md px-3 text-sm font-medium transition-colors duration-150";

// Caja dual de Hoy. Capturar reutiliza crearCapturaAccion (Tarea 10); Preguntar arma la respuesta con datos.
export function CajaDual() {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("capturar");
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState<ResultadoConsultaUi | null>(null);
  const [pendiente, empezar] = useTransition();

  function enviar() {
    const limpio = texto.trim();
    if (!limpio) {
      setError(modo === "capturar" ? "Escribe algo para anotar." : "Escribe una pregunta.");
      return;
    }
    setError("");
    empezar(async () => {
      if (modo === "capturar") {
        const r = await crearCapturaAccion(limpio);
        if (!r.ok) {
          setError(r.error);
          toast.error(r.error);
          return;
        }
        toast.success("Anotación guardada. La estoy analizando.");
        setTexto("");
        router.push("/bandeja");
        return;
      }
      const r = await consultarAccion(limpio);
      if (!r.ok) setError(r.error);
      setResultado(r.ok ? r : null);
    });
  }

  function elegir(id: string) {
    empezar(async () => {
      const r = await fichaPersonaAccion(id);
      if (!r.ok) setError(r.error);
      else setResultado(r);
    });
  }

  function cambiar(m: Modo) {
    setModo(m);
    setError("");
    if (m === "capturar") setResultado(null);
  }

  return (
    <section aria-label="Anotar o preguntar" className="flex flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
        className="rounded-xl border border-border-subtle bg-bg-surface p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] focus-within:ring-2 focus-within:ring-[--brand]"
      >
        <div role="group" aria-label="Modo" className="mb-2 inline-flex gap-1 rounded-lg bg-bg-subtle p-1">
          <button
            type="button"
            id="eos-mode-capturar"
            aria-pressed={modo === "capturar"}
            onClick={() => cambiar("capturar")}
            className={cn(MODO_BASE, modo === "capturar" ? "bg-bg-surface text-ink-primary shadow-sm" : "text-ink-secondary hover:text-ink-primary", FOCO)}
          >
            Anotar
          </button>
          <button
            type="button"
            id="eos-mode-preguntar"
            aria-pressed={modo === "preguntar"}
            onClick={() => cambiar("preguntar")}
            className={cn(MODO_BASE, modo === "preguntar" ? "bg-bg-surface text-ink-primary shadow-sm" : "text-ink-secondary hover:text-ink-primary", FOCO)}
          >
            Preguntar
          </button>
        </div>
        <label className="sr-only" htmlFor="eos-dual-input">
          {modo === "capturar" ? "Anotación" : "Pregunta"}
        </label>
        <textarea
          id="eos-dual-input"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              enviar();
            }
          }}
          maxLength={modo === "capturar" ? MAX_CAPTURA : 300}
          rows={3}
          spellCheck
          placeholder={modo === "capturar" ? "José quedó en entregar el flujo de caja el viernes…" : "¿Qué tengo con José?"}
          className="w-full resize-none bg-transparent p-1 text-sm outline-none placeholder:text-ink-muted"
        />
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="hidden text-xs text-ink-secondary md:inline">Ctrl o ⌘ + Enter para enviar</span>
          <div className="ml-auto flex gap-2">
            {texto && (
              <button type="button" onClick={() => { setTexto(""); setResultado(null); setError(""); }} className={cn(BOTON_BLANCO, "h-11 md:h-9")}>
                Limpiar
              </button>
            )}
            <button type="submit" id="eos-dual-submit" disabled={pendiente} className={cn(BOTON_MARCA, "h-11 md:h-9")}>
              {pendiente ? (modo === "capturar" ? "Guardando…" : "Buscando…") : modo === "capturar" ? "Anotar" : "Preguntar"}
            </button>
          </div>
        </div>
      </form>
      {error && (
        <p role="alert" className="text-sm text-status-danger">
          {error}
        </p>
      )}
      <div id="eos-query-result" aria-live="polite">
        {resultado?.ok && resultado.tipo === "ficha" && <div className="mt-2">{resultado.ficha}</div>}
        {resultado?.ok && resultado.tipo === "no_soportada" && (
          <p className="rounded-lg bg-bg-subtle p-4 text-sm text-ink-secondary">{resultado.mensaje}</p>
        )}
        {resultado?.ok && resultado.tipo === "candidatos" &&
          (resultado.candidatos.length === 0 ? (
            <p className="rounded-lg bg-bg-subtle p-4 text-sm text-ink-secondary">
              No encontré a nadie con ese nombre o descripción. Prueba con otro nombre, o captura a la persona dictando.
            </p>
          ) : (
            <div>
              <p className="pb-1 text-sm text-ink-secondary">¿A cuál te refieres?</p>
              <ul className="divide-y divide-border-subtle rounded-lg border border-border-subtle">
                {resultado.candidatos.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => elegir(c.id)}
                      disabled={pendiente}
                      className={cn("flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left hover:bg-bg-subtle", FOCO)}
                    >
                      <Avatar nombre={c.nombre} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink-primary">{c.nombre}</span>
                        <span className="flex items-center gap-2 text-[13px] text-ink-muted">
                          <CargoArea cargo={c.cargo} area={c.area} vacio="Sin cargo" />
                          {c.apodos_descriptores && <span className="min-w-0 truncate italic">{c.apodos_descriptores}</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
      </div>
    </section>
  );
}
