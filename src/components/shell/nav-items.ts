import {
  CalendarCheck,
  Inbox,
  ListChecks,
  MessageCircleQuestion,
  Users,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

export type ClaveContador = "bandeja" | "preguntasCriticas" | "delegadosVencidos";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  contador?: ClaveContador;
};

// Orden de docs/DESIGN.md §2. Ajustes va anclado abajo, fuera de esta lista.
export const NAV_ITEMS: NavItem[] = [
  { href: "/hoy", label: "Hoy", icon: CalendarCheck },
  { href: "/bandeja", label: "Bandeja", icon: Inbox, contador: "bandeja" },
  { href: "/personas", label: "Personas", icon: Users },
  { href: "/preguntas", label: "Preguntas", icon: MessageCircleQuestion, contador: "preguntasCriticas" },
  { href: "/pendientes", label: "Pendientes", icon: ListChecks },
  { href: "/delegados", label: "Delegados", icon: UserCheck, contador: "delegadosVencidos" },
];

export function estaActivo(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
