"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { crearCapturaAccion } from "@/app/(app)/bandeja/actions";
import { BOTON_BLANCO, BOTON_MARCA, ETIQUETA, FOCO } from "@/components/gestion/estilos";
import { MAX_CAPTURA } from "@/lib/services/capturas";
import { atajoLibre } from "@/lib/teclado";
import { cn } from "@/lib/utils";

export const EVENTO_CAPTURAR = "eos:capturar";

// Diálogo nativo: pantalla completa en móvil, centrado en escritorio. Es un textarea normal,
// sin manejadores que intercepten teclas, para que el dictado (Wispr Flow) escriba sin fricción.
export function CajaCaptura() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  const abrir = useCallback(() => {
    if (dialogo.current && !dialogo.current.open) {
      dialogo.current.showModal();
      area.current?.focus();
    }
  }, []);

  useEffect(() => {
    const alTecla = (e: KeyboardEvent) => {
      if ((e.key === "c" || e.key === "C") && atajoLibre(e)) {
        e.preventDefault();
        abrir();
      }
    };
    window.addEventListener("keydown", alTecla);
    window.addEventListener(EVENTO_CAPTURAR, abrir);
    return () => {
      window.removeEventListener("keydown", alTecla);
      window.removeEventListener(EVENTO_CAPTURAR, abrir);
    };
  }, [abrir]);

  function enviar() {
    const limpio = texto.trim();
    if (!limpio) {
      setError("Escribe algo para capturar.");
      return;
    }
    setError("");
    empezar(async () => {
      const r = await crearCapturaAccion(limpio);
      if (!r.ok) {
        setError(r.error);
        toast.error(r.error);
        return;
      }
      toast.success("Captura guardada. La estoy analizando.");
      setTexto("");
      dialogo.current?.close();
      router.push("/bandeja");
    });
  }

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="titulo-captura"
      onClick={(e) => e.target === dialogo.current && dialogo.current?.close()}
      className={cn(
        "m-0 h-dvh max-h-none w-full max-w-none bg-bg-surface p-0 backdrop:bg-black/40",
        "md:m-auto md:h-auto md:max-w-xl md:rounded-xl md:shadow-[0_4px_12px_rgba(15,23,42,0.08)]",
      )}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
        className="flex h-full flex-col gap-3 p-5 md:h-auto"
      >
        <h2 id="titulo-captura" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
          Capturar
        </h2>
        <p className="text-[13px] text-ink-secondary">
          Dicta o escribe todo junto: personas, pendientes, fechas. Revisarás la propuesta antes de que se guarde algo.
        </p>
        <label className={cn(ETIQUETA, "min-h-0 flex-1 md:flex-none")}>
          Captura
          <textarea
            ref={area}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                enviar();
              }
            }}
            maxLength={MAX_CAPTURA}
            rows={8}
            spellCheck
            autoFocus
            placeholder="José quedó en entregar el flujo de caja el viernes…"
            className={cn(
              "min-h-40 w-full flex-1 resize-none rounded-lg border border-border-subtle bg-bg-surface p-3 text-sm font-normal outline-none hover:border-border-strong md:flex-none md:resize-y",
              "focus-visible:ring-2 focus-visible:ring-[--brand]",
            )}
          />
        </label>
        <div className="flex items-center justify-between text-xs text-ink-secondary">
          <span data-num>
            {texto.length} / {MAX_CAPTURA}
          </span>
          <span className="hidden md:inline">Ctrl o ⌘ + Enter para enviar</span>
        </div>
        {error && (
          <p role="alert" className="text-sm text-status-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => dialogo.current?.close()} className={cn(BOTON_BLANCO, "h-11 md:h-9", FOCO)}>
            Cancelar
          </button>
          <button type="submit" disabled={pendiente} className={cn(BOTON_MARCA, "h-11 md:h-9")}>
            {pendiente ? "Guardando…" : "Capturar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
