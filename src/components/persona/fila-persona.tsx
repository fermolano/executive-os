import Link from "next/link";
import type { PersonaDirectorio } from "@/lib/services/personas";
import { cn } from "@/lib/utils";

export const FOCO =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--brand] focus-visible:ring-offset-2";

// Solo cuentan las palabras que empiezan con letra: "(demo)" o "- 2" no aportan iniciales.
export function iniciales(nombre: string): string {
  const partes = nombre
    .trim()
    .split(/\s+/)
    .filter((t) => /^\p{L}/u.test(t));
  if (partes.length === 0) return "?";
  const primera = Array.from(partes[0])[0];
  const ultima = partes.length > 1 ? Array.from(partes[partes.length - 1])[0] : "";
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
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium tabular-nums",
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

// Cargo como texto y área como chip tenue: dos piezas visuales, sin separador de texto.
export function CargoArea({ cargo, area, vacio }: { cargo?: string | null; area?: string | null; vacio?: string }) {
  if (!cargo && !area) return vacio ? <span>{vacio}</span> : null;
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {cargo && <span className="min-w-0 truncate">{cargo}</span>}
      {area && <Chip>{area}</Chip>}
    </span>
  );
}

export function FilaPersona({ persona }: { persona: PersonaDirectorio }) {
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
          <span className="flex items-center gap-2 text-[13px] text-ink-muted">
            <CargoArea
              cargo={persona.cargo}
              area={persona.area}
              vacio={persona.empresa_externa || "Sin cargo"}
            />
            {persona.apodos_descriptores && <span className="min-w-0 truncate italic">{persona.apodos_descriptores}</span>}
          </span>
        </span>
        {!persona.activo && <Chip>Inactivo</Chip>}
        {persona.categoria !== "Interno" && <Chip>{persona.categoria}</Chip>}
      </Link>
    </li>
  );
}
