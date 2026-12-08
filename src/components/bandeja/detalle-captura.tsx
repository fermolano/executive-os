"use client";

import { Loader2, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { aprobarCapturaAccion, descartarCapturaAccion, reintentarCapturaAccion } from "@/app/(app)/bandeja/actions";
import { BOTON_BLANCO, BOTON_MARCA, FOCO } from "@/components/gestion/estilos";
import type { Accion } from "@/lib/ai/esquemas";
import { motivoConflicto, procesandoAtascada, type CapturaVista, type Registro } from "@/lib/services/bandeja";
import { atajoLibre } from "@/lib/teclado";
import { cn } from "@/lib/utils";
import { TarjetaAccion, type PersonaOpcion } from "./tarjeta-accion";

type Props = {
  captura: CapturaVista;
  personas: PersonaOpcion[];
  registros: Record<string, Registro>;
  onTerminar: () => void;
};

const tieneAmbigua = (a: Accion) => "persona" in a && !!a.persona && "ambigua" in a.persona;

export function DetalleCaptura({ captura, personas, registros, onTerminar }: Props) {
  const [acciones, setAcciones] = useState<Accion[]>(captura.acciones);
  const [incluidas, setIncluidas] = useState<boolean[]>(() => captura.acciones.map(() => true));
  const [pendiente, empezar] = useTransition();
  const atascada = procesandoAtascada(captura.estado, captura.actualizada);

  const motivos = useMemo(
    () => acciones.map((a, i) => motivoConflicto(a, captura.conflictos[i] ?? null, registros)),
    [acciones, captura.conflictos, registros],
  );
  const nuevas = useMemo(
    () => acciones.flatMap((a) => (a.tipo === "persona_nueva" ? [{ ref: a.ref, nombre: a.nombre }] : [])),
    [acciones],
  );
  const aplicables = acciones.filter((_, i) => !motivos[i]).length;
  const elegidas = acciones.filter((_, i) => incluidas[i] && !motivos[i]);

  function aprobar() {
    if (pendiente) return;
    if (elegidas.length === 0) {
      toast.error("Marca al menos una acción para aprobar.");
      return;
    }
    if (elegidas.some(tieneAmbigua)) {
      toast.error("Elige la persona en las acciones marcadas antes de aprobar.");
      return;
    }
    empezar(async () => {
      const r = await aprobarCapturaAccion(captura.id, elegidas);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      if (r.conflictos === 0) toast.success(r.aplicadas === 1 ? "Se aplicó 1 acción." : `Se aplicaron ${r.aplicadas} acciones.`);
      else toast.warning(`Se aplicaron ${r.aplicadas}; ${r.conflictos} cambiaron desde la propuesta y siguen en la bandeja.`);
      onTerminar();
    });
  }

  function descartar() {
    if (pendiente) return;
    empezar(async () => {
      const r = await descartarCapturaAccion(captura.id);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Anotación descartada. No se guardó nada.");
      onTerminar();
    });
  }

  function reintentar() {
    empezar(async () => {
      const r = await reintentarCapturaAccion(captura.id);
      if (r.ok) toast.success("Reintentando el análisis.");
      else toast.error(r.error);
    });
  }

  // Refs al último handler: el listener se registra una sola vez.
  const manejadores = useRef({ aprobar, descartar });
  useEffect(() => {
    manejadores.current = { aprobar, descartar };
  });
  const interactiva = captura.estado === "pendiente_aprobacion";
  useEffect(() => {
    if (!interactiva) return;
    const alTecla = (e: KeyboardEvent) => {
      if (!atajoLibre(e)) return;
      if (e.key === "a" || e.key === "A") {
        e.preventDefault();
        manejadores.current.aprobar();
      } else if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        manejadores.current.descartar();
      }
    };
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  }, [interactiva]);

  return (
    <div className="flex flex-col gap-4">
      <blockquote className="whitespace-pre-wrap rounded-lg border-l-2 border-border-strong bg-bg-subtle px-4 py-3 text-sm text-ink-primary">
        {captura.texto}
      </blockquote>

      {captura.estado === "procesando" && (
        <div role="status" className="flex flex-col gap-3" aria-live="polite">
          <p className="flex items-center gap-2 text-sm text-ink-secondary">
            <Loader2 size={16} strokeWidth={1.75} aria-hidden className="motion-safe:animate-spin" />
            Analizando…
          </p>
          {atascada && (
            <div className="flex flex-col items-start gap-3 rounded-lg bg-bg-subtle p-4">
              <p className="text-sm text-ink-secondary">Está tardando más de lo normal. Puedes reintentar o descartar la anotación.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={reintentar} disabled={pendiente} className={cn(BOTON_MARCA, "h-11 md:h-9")}>
                  <RotateCcw size={16} strokeWidth={1.75} aria-hidden /> Reintentar
                </button>
                <button type="button" onClick={descartar} disabled={pendiente} className={cn(BOTON_BLANCO, "h-11 md:h-9", FOCO)}>
                  Descartar
                </button>
              </div>
            </div>
          )}
          {[0, 1].map((i) => (
            <div key={i} aria-hidden className="h-24 rounded-lg border border-dashed border-border-strong bg-bg-subtle motion-safe:animate-pulse" />
          ))}
        </div>
      )}

      {captura.estado === "error" && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg bg-status-danger-soft p-4">
          <p className="text-sm text-status-danger">
            No pude analizar esta anotación (el servicio de IA no respondió). Tu texto quedó guardado; pulsa Reintentar.
          </p>
          {captura.error && <p className="text-xs text-ink-secondary">{captura.error}</p>}
          <button type="button" onClick={reintentar} disabled={pendiente} className={cn(BOTON_MARCA, "h-11 md:h-9")}>
            <RotateCcw size={16} strokeWidth={1.75} aria-hidden /> Reintentar
          </button>
          <button type="button" onClick={descartar} disabled={pendiente} className={cn(BOTON_BLANCO, "h-11 md:h-9", FOCO)}>
            Descartar
          </button>
        </div>
      )}

      {interactiva && (
        <>
          {captura.yaAplicadas > 0 && (
            <p className="rounded-lg bg-bg-subtle px-3 py-2 text-[13px] text-ink-secondary">
              Ya se aplicaron {captura.yaAplicadas} acciones de esta anotación. Aquí quedan las que cambiaron desde la propuesta: descártalas o revísalas en su módulo.
            </p>
          )}
          {acciones.length === 0 ? (
            <p className="text-sm text-ink-secondary">
              No encontré acciones en este texto. Puedes descartarlo y anotarlo de nuevo con más detalle.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {acciones.map((a, i) => (
                <TarjetaAccion
                  key={i}
                  accion={a}
                  onCambio={(n) => setAcciones((p) => p.map((x, j) => (j === i ? n : x)))}
                  incluida={incluidas[i] ?? true}
                  onIncluir={(v) => setIncluidas((p) => p.map((x, j) => (j === i ? v : x)))}
                  conflicto={motivos[i]}
                  personas={personas}
                  nuevas={nuevas}
                  registros={registros}
                />
              ))}
            </ul>
          )}
          {(captura.descartadas.length > 0 || captura.ilegibles > 0) && (
            <p className="text-xs text-ink-secondary">
              {captura.descartadas.length + captura.ilegibles} acciones propuestas se omitieron por referirse a personas o ítems que no existen.
            </p>
          )}
          <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-2 bg-bg-surface px-1 py-2">
            <button type="button" onClick={descartar} disabled={pendiente} title="Descartar (D)" className={cn(BOTON_BLANCO, "h-11 md:h-9", FOCO)}>
              Descartar (D)
            </button>
            {acciones.length > 0 && (
              <button type="button" onClick={aprobar} disabled={pendiente} title="Aprobar (A)" className={cn(BOTON_MARCA, "h-11 md:h-9")}>
                {pendiente ? "Aplicando…" : elegidas.length === aplicables ? "Aprobar todo (A)" : `Aprobar ${elegidas.length} de ${aplicables} (A)`}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
