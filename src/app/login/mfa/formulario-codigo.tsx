"use client";

import { useActionState } from "react";
import { verificarCodigo, type EstadoForm } from "../actions";

const inicial: EstadoForm = { error: null };

export function FormularioCodigo({ factorId }: { factorId: string }) {
  const [estado, accion, pendiente] = useActionState(verificarCodigo, inicial);
  return (
    <form action={accion} className="mt-4 flex flex-col gap-4">
      <input type="hidden" name="factorId" value={factorId} />
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-primary">
        Código de 6 dígitos
        <input
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          required
          autoFocus
          className="h-10 rounded-lg border border-border-strong bg-bg-surface px-3 text-sm font-normal tracking-widest outline-none focus-visible:ring-2 focus-visible:ring-brand"
        />
      </label>
      {estado.error && (
        <p role="alert" className="rounded-lg bg-status-danger-soft px-3 py-2 text-sm text-status-danger">
          {estado.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pendiente}
        className="h-10 rounded-lg bg-brand text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
      >
        {pendiente ? "Verificando…" : "Verificar"}
      </button>
    </form>
  );
}
