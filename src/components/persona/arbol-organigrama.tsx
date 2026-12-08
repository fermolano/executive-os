"use client";

import { Cake, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { NodoArbol } from "./arbol";
import { Chip, FOCO } from "./fila-persona";

export type AlertasNodo = { vencidos: number; cumpleDias: number | null };

function Nodo({
  nodo,
  alertas,
  nivel,
  esRaiz = false,
}: {
  nodo: Pick<NodoArbol, "id" | "nombre" | "cargo"> & { hijos: NodoArbol[] };
  alertas: Record<string, AlertasNodo>;
  nivel: number;
  esRaiz?: boolean;
}) {
  const [abierto, setAbierto] = useState(nivel < 2);
  const tieneHijos = nodo.hijos.length > 0;
  const a = alertas[nodo.id];
  const Icono = abierto ? ChevronDown : ChevronRight;

  function teclas(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight" && tieneHijos) {
      e.preventDefault();
      setAbierto(true);
    } else if (e.key === "ArrowLeft" && tieneHijos) {
      e.preventDefault();
      setAbierto(false);
    }
  }

  return (
    <li>
      <div className="flex min-h-11 items-center gap-2 rounded-lg px-1 hover:bg-bg-subtle" style={{ marginLeft: nivel * 20 }}>
        {tieneHijos ? (
          <button
            type="button"
            onClick={() => setAbierto(!abierto)}
            onKeyDown={teclas}
            aria-expanded={abierto}
            aria-label={`${abierto ? "Contraer" : "Expandir"} ${nodo.nombre}`}
            className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-bg-subtle", FOCO)}
          >
            <Icono size={16} strokeWidth={1.75} aria-hidden />
          </button>
        ) : (
          <span className="size-8 shrink-0" aria-hidden />
        )}
        {esRaiz ? (
          <span className="text-sm font-semibold text-ink-primary">{nodo.nombre} (yo)</span>
        ) : (
          <Link href={`/personas/${nodo.id}`} className={cn("text-sm font-medium text-ink-primary hover:underline", FOCO)}>
            {nodo.nombre}
          </Link>
        )}
        {nodo.cargo && <span className="hidden truncate text-[13px] text-ink-muted sm:inline">{nodo.cargo}</span>}
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {a && a.vencidos > 0 && <Chip tono="danger">{a.vencidos} {a.vencidos === 1 ? "vencido" : "vencidos"}</Chip>}
          {a && a.cumpleDias !== null && a.cumpleDias <= 7 && (
            <Chip tono="brand">
              <Cake size={14} strokeWidth={1.75} aria-hidden /> {a.cumpleDias === 0 ? "hoy" : `en ${a.cumpleDias} d`}
            </Chip>
          )}
          {tieneHijos && (
            <span className="text-[13px] text-ink-secondary tabular-nums">
              {nodo.hijos.length} {nodo.hijos.length === 1 ? "reporte" : "reportes"}
            </span>
          )}
        </span>
      </div>
      {tieneHijos && abierto && (
        <ul>
          {nodo.hijos.map((h) => (
            <Nodo key={h.id} nodo={h} alertas={alertas} nivel={nivel + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function ArbolOrganigrama({
  raiz,
  arbol,
  alertas,
}: {
  raiz: { id: string; nombre: string };
  arbol: NodoArbol[];
  alertas: Record<string, AlertasNodo>;
}) {
  if (arbol.length === 0) {
    return (
      <p className="max-w-md text-sm text-ink-secondary">
        Aún no hay reportes en el organigrama. Crea una persona y elige a quién reporta.
      </p>
    );
  }
  return (
    <ul aria-label="Organigrama" className="flex flex-col">
      <Nodo nodo={{ ...raiz, cargo: "", hijos: arbol }} alertas={alertas} nivel={0} esRaiz />
    </ul>
  );
}
