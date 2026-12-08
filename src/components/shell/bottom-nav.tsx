"use client";

import { CalendarCheck, Ellipsis, Inbox, LogOut, Plus, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Drawer } from "vaul";
import { EVENTO_CAPTURAR } from "@/components/captura/caja-captura";
import { cerrarSesion } from "@/app/login/actions";
import type { Contadores } from "@/lib/services/contadores";
import { cn } from "@/lib/utils";
import { estaActivo, NAV_ITEMS } from "./nav-items";

const FOCO =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--brand] focus-visible:ring-offset-2";
const ITEM = "flex min-h-14 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]";
const FILA =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary";

// Rutas que viven dentro de "Más".
const RUTAS_MAS = ["/preguntas", "/pendientes", "/delegados", "/ajustes"];
const ITEMS_MAS = NAV_ITEMS.filter((i) => RUTAS_MAS.includes(i.href));

export function BottomNav({ contadores }: { contadores: Contadores }) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const masActivo = RUTAS_MAS.some((r) => estaActivo(pathname, r));
  const principales = [
    { href: "/hoy", label: "Hoy", icon: CalendarCheck, cuenta: 0 },
    { href: "/bandeja", label: "Bandeja", icon: Inbox, cuenta: contadores.bandeja },
  ];
  const personas = { href: "/personas", label: "Personas", icon: Users, cuenta: 0 };
  const renderItem = (i: (typeof principales)[number]) => {
    const activo = estaActivo(pathname, i.href);
    const Icono = i.icon;
    return (
      <Link
        key={i.href}
        href={i.href}
        aria-current={activo ? "page" : undefined}
        className={cn(ITEM, activo ? "font-medium text-brand" : "text-ink-secondary", FOCO)}
      >
        <span className="relative">
          <Icono size={20} strokeWidth={1.75} aria-hidden />
          {i.cuenta > 0 && (
            <span
              data-num
              className="absolute -right-3 -top-1.5 rounded-full bg-brand px-1.5 text-[10px] font-medium text-white"
            >
              {i.cuenta}
            </span>
          )}
        </span>
        {i.label}
      </Link>
    );
  };
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border-subtle bg-bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {principales.map(renderItem)}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(EVENTO_CAPTURAR))}
        className={cn(ITEM, "text-brand", FOCO)}
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-brand text-white">
          <Plus size={20} strokeWidth={1.75} aria-hidden />
        </span>
        Capturar
      </button>
      {renderItem(personas)}
      <Drawer.Root open={abierto} onOpenChange={setAbierto}>
        <Drawer.Trigger
          className={cn(ITEM, masActivo ? "font-medium text-brand" : "text-ink-secondary", FOCO)}
          aria-current={masActivo ? "page" : undefined}
        >
          <Ellipsis size={20} strokeWidth={1.75} aria-hidden />
          Más
        </Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-xl bg-bg-surface px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 outline-none">
            <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border-strong" />
            <Drawer.Title className="px-3 pb-2 text-base font-semibold text-ink-primary">Más</Drawer.Title>
            <Drawer.Description className="sr-only">
              Preguntas, pendientes, delegados, ajustes y cierre de sesión.
            </Drawer.Description>
            <nav aria-label="Más opciones" className="flex flex-col gap-0.5">
              {ITEMS_MAS.map((item) => {
                const cuenta = item.contador ? contadores[item.contador] : 0;
                const activo = estaActivo(pathname, item.href);
                const Icono = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setAbierto(false)}
                    aria-current={activo ? "page" : undefined}
                    className={cn(FILA, activo && "bg-brand-soft font-medium text-ink-primary", FOCO)}
                  >
                    <Icono size={18} strokeWidth={1.75} aria-hidden />
                    {item.label}
                    {cuenta > 0 && (
                      <span
                        data-num
                        className="ml-auto rounded-md bg-bg-subtle px-1.5 text-xs font-medium text-ink-primary"
                      >
                        {cuenta}
                      </span>
                    )}
                  </Link>
                );
              })}
              <div className="my-1 border-t border-border-subtle" />
              <Link
                href="/ajustes"
                onClick={() => setAbierto(false)}
                aria-current={estaActivo(pathname, "/ajustes") ? "page" : undefined}
                className={cn(FILA, estaActivo(pathname, "/ajustes") && "bg-brand-soft font-medium text-ink-primary", FOCO)}
              >
                <Settings size={18} strokeWidth={1.75} aria-hidden /> Ajustes
              </Link>
              <form action={cerrarSesion}>
                <button type="submit" className={cn(FILA, FOCO)}>
                  <LogOut size={18} strokeWidth={1.75} aria-hidden /> Cerrar sesión
                </button>
              </form>
            </nav>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </nav>
  );
}
