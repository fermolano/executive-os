import { FOCO } from "@/components/persona/fila-persona";
import { cn } from "@/lib/utils";

export { FOCO };
export const CAMPO =
  "h-10 w-full rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-normal outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-[--brand]";
export const ETIQUETA = "flex flex-col gap-1.5 text-sm font-medium text-ink-primary";
export const BOTON_BLANCO = cn(
  "inline-flex h-9 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-medium text-ink-primary hover:bg-bg-subtle disabled:opacity-60",
  FOCO,
);
export const BOTON_MARCA = cn(
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60",
  FOCO,
);
// En escritorio las acciones secundarias aparecen al pasar el cursor o al enfocar.
export const ACCION_HOVER =
  "lg:opacity-0 lg:transition-opacity lg:duration-150 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100";
