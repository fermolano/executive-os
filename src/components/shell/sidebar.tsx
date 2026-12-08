"use client";

import { LogOut, Plus, Search, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EVENTO_CAPTURAR } from "@/components/captura/caja-captura";
import { EVENTO_BUSCAR } from "./busqueda-cmdk";
import { cerrarSesion } from "@/app/login/actions";
import type { Contadores } from "@/lib/services/contadores";
import { cn } from "@/lib/utils";
import { estaActivo, NAV_ITEMS } from "./nav-items";

const FOCO =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--brand] focus-visible:ring-offset-2";

export function Sidebar({ nombre, contadores }: { nombre: string; contadores: Contadores }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto bg-bg-frame px-3 py-4 lg:flex">
      <div className="px-2 pb-4">
        <p className="text-[15px] font-bold tracking-[-0.01em] text-ink-primary">Executive OS</p>
        <p className="truncate text-xs text-ink-secondary">{nombre}</p>
      </div>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(EVENTO_CAPTURAR))}
        title="Anotar (C)"
        className={cn(
          "flex h-9 items-center justify-center gap-2 rounded-lg bg-brand text-sm font-medium text-white transition-colors duration-150 hover:bg-brand-hover",
          FOCO,
        )}
      >
        <Plus size={16} strokeWidth={1.75} aria-hidden /> Anotar
        <kbd className="text-xs text-white/80">C</kbd>
      </button>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(EVENTO_BUSCAR))}
        title="Buscar (⌘K o /)"
        className={cn(
          "mt-2 flex h-9 items-center gap-2 rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm text-ink-secondary hover:bg-bg-subtle",
          FOCO,
        )}
      >
        <Search size={16} strokeWidth={1.75} aria-hidden /> Buscar
        <kbd className="ml-auto text-xs text-ink-muted">⌘K</kbd>
      </button>
      <nav aria-label="Principal" className="mt-4 flex flex-col gap-0.5">
        {NAV_ITEMS.map((item) => {
          const activo = estaActivo(pathname, item.href);
          const cuenta = item.contador ? contadores[item.contador] : 0;
          const Icono = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={activo ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-150",
                activo
                  ? "bg-brand-soft font-medium text-ink-primary"
                  : "text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary",
                FOCO,
              )}
            >
              <Icono size={18} strokeWidth={1.75} aria-hidden />
              {item.label}
              {cuenta > 0 && (
                <span
                  data-num
                  className="ml-auto rounded-md bg-bg-surface px-1.5 text-xs font-medium text-ink-primary"
                >
                  {cuenta}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col gap-0.5 border-t border-border-subtle pt-3">
        <Link
          href="/ajustes"
          aria-current={estaActivo(pathname, "/ajustes") ? "page" : undefined}
          className={cn(
            "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary",
            estaActivo(pathname, "/ajustes") && "bg-brand-soft font-medium text-ink-primary",
            FOCO,
          )}
        >
          <Settings size={18} strokeWidth={1.75} aria-hidden /> Ajustes
        </Link>
        <form action={cerrarSesion}>
          <button
            type="submit"
            className={cn(
              "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary",
              FOCO,
            )}
          >
            <LogOut size={18} strokeWidth={1.75} aria-hidden /> Cerrar sesión
          </button>
        </form>
      </div>
    </aside>
  );
}
