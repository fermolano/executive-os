"use client";

import { Check, X } from "lucide-react";
import { Fragment, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { cerrarDelegadoAccion, guardarNotasAccion } from "@/app/(app)/delegados/actions";
import { Avatar } from "@/components/persona/fila-persona";
import { fechaCorta } from "@/lib/fechas";
import { filtrarDelegados, type DelegadoConSemaforo, type Semaforo } from "@/lib/services/delegados";
import { cn } from "@/lib/utils";
import { ChipSemaforo } from "./chip-semaforo";
import { ACCION_HOVER, BOTON_BLANCO, BOTON_MARCA, CAMPO, ETIQUETA } from "./estilos";
import { Casilla, SelectFiltro } from "./filtros";

type Persona = { id: string; nombre: string; cargo: string };

export function DelegadosVista({
  delegados,
  personas,
  yoId,
  jefes,
  hoy,
}: {
  delegados: DelegadoConSemaforo[];
  personas: Persona[];
  yoId: string;
  jefes: Record<string, string | null>;
  hoy: string;
}) {
  const [personaId, setPersonaId] = useState("");
  const [directos, setDirectos] = useState(false);
  const [semaforo, setSemaforo] = useState("");
  const [notasAbiertas, setNotasAbiertas] = useState<string | null>(null);
  const [enCurso, empezar] = useTransition();

  const nombres = useMemo(() => new Map(personas.map((p) => [p.id, p])), [personas]);
  const visibles = filtrarDelegados(delegados, {
    personaId: personaId || undefined,
    soloReportesDirectos: directos,
    semaforo: (semaforo || undefined) as Semaforo | undefined,
    yoId,
    jefes,
  });
  const responsables = useMemo(
    () => personas.filter((p) => delegados.some((d) => d.persona_id === p.id)).map((p) => ({ id: p.id, texto: p.nombre })),
    [personas, delegados],
  );

  function cerrar(d: DelegadoConSemaforo, estado: "Completado" | "Cancelado") {
    if (estado === "Cancelado" && !window.confirm(`¿Cancelar “${d.tarea}”? Dejará de aparecer en Delegados.`)) return;
    empezar(async () => {
      const r = await cerrarDelegadoAccion(d.id, estado);
      if (r.ok) toast.success(estado === "Completado" ? "Delegado completado" : "Delegado cancelado");
      else toast.error(r.error);
    });
  }

  function acciones(d: DelegadoConSemaforo) {
    return (
      <div className={cn("flex items-center gap-1.5", ACCION_HOVER)}>
        <button type="button" disabled={enCurso} onClick={() => cerrar(d, "Completado")} className={BOTON_BLANCO}>
          <Check size={14} strokeWidth={1.75} aria-hidden /> Completar
        </button>
        <button type="button" onClick={() => setNotasAbiertas(notasAbiertas === d.id ? null : d.id)} className={BOTON_BLANCO} aria-expanded={notasAbiertas === d.id}>
          Notas
        </button>
        <button type="button" disabled={enCurso} onClick={() => cerrar(d, "Cancelado")} className={BOTON_BLANCO} aria-label={`Cancelar ${d.tarea}`}>
          <X size={14} strokeWidth={1.75} aria-hidden /> Cancelar
        </button>
      </div>
    );
  }

  const fechaTexto = (iso: string) => <span title={iso}>{fechaCorta(iso, hoy)}</span>;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">Delegados</h1>

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full sm:w-64">
          <SelectFiltro etiqueta="Responsable" valor={personaId} onCambio={setPersonaId} vacio="Todos" opciones={responsables} />
        </div>
        <div className="w-full sm:w-44">
          <SelectFiltro
            etiqueta="Semáforo"
            valor={semaforo}
            onCambio={setSemaforo}
            vacio="Todos"
            opciones={[
              { id: "Vencido", texto: "Vencido" },
              { id: "Próximo", texto: "Próximo" },
              { id: "A tiempo", texto: "A tiempo" },
            ]}
          />
        </div>
        <Casilla marcada={directos} onCambio={setDirectos} texto="Solo reportes directos" />
      </div>

      {visibles.length === 0 ? (
        <p className="text-sm text-ink-secondary">
          {delegados.length === 0
            ? "No hay delegados abiertos. Delega un pendiente desde Pendientes con “Delegar →”."
            : "Ningún delegado coincide con estos filtros."}
        </p>
      ) : (
        <>
          <table className="hidden w-full text-left md:table">
            <thead>
              <tr className="bg-bg-subtle text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
                <th className="px-3 py-2">Tarea</th>
                <th className="px-3 py-2">Responsable</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2 text-right">Límite</th>
                <th className="px-3 py-2 text-right">Check-in</th>
                <th className="px-3 py-2">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((d) => {
                const p = nombres.get(d.persona_id);
                return (
                  <Fragment key={d.id}>
                    <tr className="group border-b border-border-subtle text-sm transition-colors duration-150 hover:bg-bg-subtle">
                      <td className="max-w-xs truncate px-3 py-2 font-medium text-ink-primary">{d.tarea}</td>
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-2">
                          <Avatar nombre={p?.nombre ?? "?"} />
                          <span className="truncate text-ink-primary">{p?.nombre ?? "—"}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <ChipSemaforo semaforo={d.semaforo} />
                      </td>
                      <td className="px-3 py-2 text-right text-[13px] tabular-nums text-ink-secondary">{fechaTexto(d.fecha_limite)}</td>
                      <td className="px-3 py-2 text-right text-[13px] tabular-nums text-ink-muted">
                        {d.fecha_checkin ? fechaTexto(d.fecha_checkin) : "—"}
                      </td>
                      <td className="px-3 py-2">{acciones(d)}</td>
                    </tr>
                    {notasAbiertas === d.id && (
                      <tr className="border-b border-border-subtle">
                        <td colSpan={6} className="px-3 py-3">
                          <EditorNotas key={d.id} delegado={d} onCerrar={() => setNotasAbiertas(null)} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>

          <ul className="flex flex-col md:hidden">
            {visibles.map((d) => {
              const p = nombres.get(d.persona_id);
              return (
                <li key={d.id} className="group flex flex-col gap-2 border-b border-border-subtle py-3 last:border-b-0">
                  <div className="flex items-start gap-3">
                    <Avatar nombre={p?.nombre ?? "?"} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink-primary">{d.tarea}</span>
                      <span className="block truncate text-[13px] text-ink-muted">{p?.nombre ?? "—"}</span>
                    </span>
                    <ChipSemaforo semaforo={d.semaforo} />
                  </div>
                  <div className="flex items-center justify-between text-[13px] tabular-nums text-ink-secondary">
                    <span>Límite {fechaTexto(d.fecha_limite)}</span>
                    {d.fecha_checkin && <span className="text-ink-muted">Check-in {fechaTexto(d.fecha_checkin)}</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5 [&>div]:flex-wrap">{acciones(d)}</div>
                  {notasAbiertas === d.id && <EditorNotas key={d.id} delegado={d} onCerrar={() => setNotasAbiertas(null)} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function EditorNotas({ delegado, onCerrar }: { delegado: DelegadoConSemaforo; onCerrar: () => void }) {
  const [enCurso, empezar] = useTransition();
  const [error, setError] = useState("");

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const notas = String(new FormData(e.currentTarget).get("notas") ?? "");
    empezar(async () => {
      const r = await guardarNotasAccion(delegado.id, notas);
      if (r.ok) {
        toast.success("Notas guardadas");
        onCerrar();
      } else {
        setError(r.error);
        toast.error(r.error);
      }
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-2">
      <label className={ETIQUETA}>
        Notas de seguimiento
        <textarea name="notas" defaultValue={delegado.notas_seguimiento} maxLength={4000} rows={3} className={cn(CAMPO, "h-auto py-2")} />
      </label>
      {error && (
        <p role="alert" className="text-[13px] text-status-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCerrar} className={BOTON_BLANCO}>
          Cerrar
        </button>
        <button type="submit" disabled={enCurso} className={BOTON_MARCA}>
          {enCurso ? "Guardando…" : "Guardar notas"}
        </button>
      </div>
    </form>
  );
}
