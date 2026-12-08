import { ArrowRight } from "lucide-react";

export function textoValor(v: unknown): string {
  if (v === null || v === undefined || v === "") return "(vacío)";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "(vacío)";
  return String(v);
}

// "antes → después": el valor anterior tachado en gris y el nuevo (texto o campo editable) en primario.
export function DiffCampo({
  etiqueta,
  antes,
  despues,
}: {
  etiqueta: string;
  antes: unknown;
  despues: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-ink-secondary">{etiqueta}</span>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <s className="text-ink-muted">
          <span className="sr-only">Antes: </span>
          {textoValor(antes)}
        </s>
        <ArrowRight size={14} strokeWidth={1.75} aria-hidden className="shrink-0 text-ink-muted" />
        <span className="min-w-0 text-ink-primary">
          <span className="sr-only">Después: </span>
          {despues}
        </span>
      </div>
    </div>
  );
}
