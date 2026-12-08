"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { EVENTO_BUSCAR } from "./busqueda-cmdk";

const FOCO =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--brand] focus-visible:ring-offset-2";

// En móvil no hay teclado ni barra lateral: este botón es la única entrada a la búsqueda.
export function EncabezadoMovil() {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border-subtle bg-bg-surface px-4 py-1 lg:hidden">
      <p className="text-[15px] font-bold tracking-[-0.01em] text-ink-primary">Executive OS</p>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(EVENTO_BUSCAR))}
        className={cn(
          "flex size-11 items-center justify-center rounded-lg text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary",
          FOCO,
        )}
      >
        <Search size={20} strokeWidth={1.75} aria-hidden />
        <span className="sr-only">Buscar</span>
      </button>
    </header>
  );
}
