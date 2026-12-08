import Link from "next/link";
import type { PersonaDirectorio } from "@/lib/services/personas";
import { cn } from "@/lib/utils";

export const FOCO =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--brand] focus-visible:ring-offset-2";

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primera = partes[0][0] ?? "";
  const ultima = partes.length > 1 ? (partes[partes.length - 1][0] ?? "") : "";
  return (primera + ultima).toUpperCase();
}

export function Avatar({ nombre, tamano = 28 }: { nombre: string; tamano?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: tamano, height: tamano }}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-bg-subtle font-medium text-ink-secondary",
        tamano >= 40 ? "text-sm" : "text-[11px]",
      )}
    >
      {iniciales(nombre)}
    </span>
  );
}

export function Chip({ children, tono = "neutro" }: { children: React.ReactNode; tono?: "neutro" | "warn" | "danger" | "brand" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        tono === "neutro" && "bg-bg-subtle text-ink-secondary",
        tono === "warn" && "bg-status-warn-soft text-status-warn",
        tono === "danger" && "bg-status-danger-soft text-status-danger",
        tono === "brand" && "bg-brand-soft text-brand",
      )}
    >
      {children}
    </span>
  );
}

export function FilaPersona({ persona }: { persona: PersonaDirectorio }) {
  const detalle = [persona.cargo, persona.area].filter(Boolean).join(" · ");
  return (
    <li>
      <Link
        href={`/personas/${persona.id}`}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-bg-subtle",
          FOCO,
        )}
      >
        <Avatar nombre={persona.nombre} />
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-sm font-medium", persona.activo ? "text-ink-primary" : "text-ink-muted")}>
            {persona.nombre}
          </span>
          <span className="block truncate text-[13px] text-ink-muted">
            {detalle || persona.empresa_externa || "Sin cargo"}
            {persona.apodos_descriptores ? ` · ${persona.apodos_descriptores}` : ""}
          </span>
        </span>
        {!persona.activo && <Chip>Inactivo</Chip>}
        {persona.categoria !== "Interno" && <Chip>{persona.categoria}</Chip>}
      </Link>
    </li>
  );
}
