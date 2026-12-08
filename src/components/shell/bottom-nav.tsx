"use client";

import { Ellipsis, Inbox, CalendarCheck, Plus, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Contadores } from "@/lib/services/contadores";
import { cn } from "@/lib/utils";
import { estaActivo } from "./nav-items";

const FOCO =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--brand] focus-visible:ring-offset-2";
const ITEM = "flex min-h-14 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]";

export function BottomNav({ contadores }: { contadores: Contadores }) {
  const pathname = usePathname();
  const normal = [
    { href: "/hoy", label: "Hoy", icon: CalendarCheck, cuenta: 0 },
    { href: "/bandeja", label: "Bandeja", icon: Inbox, cuenta: contadores.bandeja },
  ];
  const derecha = [
    { href: "/personas", label: "Personas", icon: Users, cuenta: 0 },
    { href: "/ajustes", label: "Más", icon: Ellipsis, cuenta: 0 },
  ];
  const renderItem = (i: (typeof normal)[number]) => {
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
      {normal.map(renderItem)}
      <Link href="/hoy#capturar" className={cn(ITEM, "text-brand", FOCO)}>
        <span className="flex size-10 items-center justify-center rounded-full bg-brand text-white">
          <Plus size={20} strokeWidth={1.75} aria-hidden />
        </span>
        Capturar
      </Link>
      {derecha.map(renderItem)}
    </nav>
  );
}
