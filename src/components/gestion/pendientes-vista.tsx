"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { completarPendienteAccion } from "@/app/(app)/pendientes/actions";
import { Avatar } from "@/components/persona/fila-persona";
import { fechaCorta } from "@/lib/fechas";
import { esFocoCritico, ordenarPendientes, type Pendiente } from "@/lib/services/pendientes";
import { cn } from "@/lib/utils";
import { BOTON_BLANCO, FOCO } from "./estilos";
import { Casilla } from "./filtros";
import { ModalDelegar, type OpcionResponsable } from "./modal-delegar";

export function PendientesVista({
  pendientes,
  responsables,
  nombresExtra,
  hoy,
}: {
  pendientes: Pendiente[];
  responsables: OpcionResponsable[];
  nombresExtra: { id: string; nombre: string }[];
  hoy: string;
}) {
  const [soloCritico, setSoloCritico] = useState(false);
  const [delegando, setDelegando] = useState<Pendiente | null>(null);
  const [enCurso, empezar] = useTransition();
  const [completando, setCompletando] = useState<string | null>(null);

  const nombres = useMemo(() => new Map([...responsables, ...nombresExtra].map((r) => [r.id, r.nombre])), [responsables, nombresExtra]);
  const ordenados = useMemo(() => ordenarPendientes(pendientes, hoy), [pendientes, hoy]);
  const visibles = soloCritico ? ordenados.filter((p) => esFocoCritico(p, hoy)) : ordenados;

  function completar(p: Pendiente) {
    setCompletando(p.id);
    empezar(async () => {
      const r = await completarPendienteAccion(p.id);
      setCompletando(null);
      if (r.ok) toast.success(`Completado: ${p.titulo}`);
      else toast.error(r.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">Pendientes</h1>
        <Casilla marcada={soloCritico} onCambio={setSoloCritico} texto="Solo foco crítico" />
      </div>

      {visibles.length === 0 ? (
        <p className="text-sm text-ink-secondary">
          {pendientes.length === 0
            ? "No tienes pendientes. Captura uno dictando o desde la Bandeja."
            : "Nada vencido ni crítico. Desmarca “Solo foco crítico” para ver el resto."}
        </p>
      ) : (
        <ul className="flex flex-col">
          {visibles.map((p) => {
            const vencido = !!p.fecha_limite && p.fecha_limite < hoy;
            const proximo = !!p.fecha_limite && p.fecha_limite === hoy;
            return (
              <li
                key={p.id}
                className={cn(
                  "flex items-center gap-3 border-b border-border-subtle py-1 transition-opacity duration-150 last:border-b-0",
                  completando === p.id && "opacity-50",
                )}
              >
                <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center" title="Completar">
                  <input
                    type="checkbox"
                    checked={false}
                    disabled={enCurso}
                    onChange={() => completar(p)}
                    aria-label={`Completar: ${p.titulo}`}
                    className={cn("size-[18px] accent-[--brand]", FOCO)}
                  />
                </label>
                {p.persona_id && nombres.has(p.persona_id) && <Avatar nombre={nombres.get(p.persona_id) ?? "?"} />}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    {p.prioridad === "Alta" && (
                      <span aria-hidden className="size-2 shrink-0 rounded-full bg-status-warn" />
                    )}
                    <span className="truncate text-sm font-medium text-ink-primary">{p.titulo}</span>
                    {p.prioridad === "Alta" && <span className="sr-only">Prioridad alta</span>}
                  </span>
                  {p.persona_id && nombres.has(p.persona_id) && (
                    <span className="block truncate text-[13px] text-ink-muted">{nombres.get(p.persona_id)}</span>
                  )}
                </span>
                <button type="button" onClick={() => setDelegando(p)} className={BOTON_BLANCO}>
                  Delegar →
                </button>
                <span
                  className={cn(
                    "w-16 shrink-0 text-right text-[13px] tabular-nums",
                    vencido ? "font-medium text-status-danger" : proximo ? "font-medium text-status-warn" : "text-ink-muted",
                  )}
                  title={p.fecha_limite ?? undefined}
                >
                  {p.fecha_limite ? fechaCorta(p.fecha_limite, hoy) : "sin fecha"}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <ModalDelegar pendiente={delegando} responsables={responsables} onCerrar={() => setDelegando(null)} />
    </div>
  );
}
