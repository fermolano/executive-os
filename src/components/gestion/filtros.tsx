"use client";

import { cn } from "@/lib/utils";
import { CAMPO, ETIQUETA, FOCO } from "./estilos";

export function Pestanas<T extends string>({
  valor,
  opciones,
  onCambio,
  etiqueta,
}: {
  valor: T;
  opciones: { id: T; texto: string; cuenta?: number }[];
  onCambio: (id: T) => void;
  etiqueta: string;
}) {
  return (
    <div role="tablist" aria-label={etiqueta} className="flex items-center gap-1 border-b border-border-subtle">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={valor === o.id}
          onClick={() => onCambio(o.id)}
          className={cn(
            "-mb-px flex h-11 items-center gap-1.5 border-b-2 px-3 text-sm transition-colors duration-150",
            valor === o.id ? "border-brand font-medium text-ink-primary" : "border-transparent text-ink-secondary hover:text-ink-primary",
            FOCO,
          )}
        >
          {o.texto}
          {o.cuenta !== undefined && <span className="tabular-nums text-xs text-ink-muted">{o.cuenta}</span>}
        </button>
      ))}
    </div>
  );
}

export function ChipsFiltro({
  valor,
  opciones,
  onCambio,
  etiqueta,
}: {
  valor: string;
  opciones: string[];
  onCambio: (v: string) => void;
  etiqueta: string;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-1.5">
      {opciones.map((o) => {
        const activo = valor === o;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={activo}
            onClick={() => onCambio(activo ? "" : o)}
            className={cn(
              "inline-flex min-h-8 items-center rounded-md px-2.5 text-xs font-medium transition-colors duration-150",
              activo ? "bg-brand-soft text-brand" : "bg-bg-subtle text-ink-secondary hover:bg-border-subtle",
              FOCO,
            )}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

export function SelectFiltro({
  etiqueta,
  valor,
  onCambio,
  opciones,
  vacio,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  opciones: { id: string; texto: string }[];
  vacio: string;
}) {
  return (
    <label className={ETIQUETA}>
      {etiqueta}
      <select value={valor} onChange={(e) => onCambio(e.target.value)} className={CAMPO}>
        <option value="">{vacio}</option>
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.texto}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Casilla({ marcada, onCambio, texto }: { marcada: boolean; onCambio: (v: boolean) => void; texto: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink-secondary">
      <input
        type="checkbox"
        checked={marcada}
        onChange={(e) => onCambio(e.target.checked)}
        className={cn("size-4 rounded-[4px] accent-[--brand]", FOCO)}
      />
      {texto}
    </label>
  );
}
