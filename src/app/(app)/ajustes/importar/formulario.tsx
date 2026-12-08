"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { LIMITE_BYTES } from "@/lib/services/importacion-limites";
import { confirmarImportacion, previsualizarImportacion, type VistaPrevia } from "./actions";

function Grupo({
  titulo,
  alerta,
  vacio,
  children,
}: {
  titulo: string;
  alerta?: boolean;
  vacio: boolean;
  children: React.ReactNode;
}) {
  if (vacio) return null;
  return (
    <section className="border-t border-border-subtle pt-6">
      <h2 className={`text-[15px] font-semibold tracking-[-0.01em] ${alerta ? "text-status-danger" : "text-ink-primary"}`}>
        {titulo}
      </h2>
      <ul className="mt-2 flex flex-col text-sm text-ink-secondary">{children}</ul>
    </section>
  );
}

const FILA = "border-t border-border-subtle py-2 first:border-t-0";

export function FormularioImportar() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vista, setVista] = useState<VistaPrevia | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();
  const entrada = useRef<HTMLInputElement>(null);

  function datos(f: File) {
    const fd = new FormData();
    fd.set("archivo", f);
    return fd;
  }

  function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setVista(null);
    setError(null);
    setArchivo(null);
    if (!f) return;
    if (f.size > LIMITE_BYTES) {
      setError("El archivo supera 1 MB. Divídelo en partes más pequeñas.");
      return;
    }
    setArchivo(f);
    empezar(async () => {
      const r = await previsualizarImportacion(datos(f));
      if (r.ok) setVista(r.vista);
      else setError(r.error);
    });
  }

  function importar() {
    if (!archivo) return;
    empezar(async () => {
      const r = await confirmarImportacion(datos(archivo));
      if (r.ok) {
        toast.success(`Importación lista: ${r.creadas} creadas, ${r.actualizadas} actualizadas`);
        setVista(null);
        setArchivo(null);
        if (entrada.current) entrada.current.value = "";
      } else {
        toast.error(r.error);
      }
    });
  }

  const bloqueado = !vista || vista.ambiguas.length > 0 || vista.ciclos.length > 0 || vista.total === 0;

  return (
    <div className="flex flex-col gap-6">
      <label className="flex max-w-md flex-col gap-1.5 text-sm font-medium text-ink-primary">
        Archivo CSV
        <input
          ref={entrada}
          type="file"
          accept=".csv,text/csv"
          onChange={elegir}
          disabled={pendiente}
          className="rounded-lg border border-border-strong bg-bg-surface p-2 text-sm font-normal file:mr-3 file:rounded-md file:border-0 file:bg-bg-subtle file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
        <span className="text-[13px] font-normal text-ink-muted">Hasta 1 MB y 2.000 filas.</span>
      </label>

      {pendiente && !vista && <p role="status" className="text-sm text-ink-secondary">Leyendo el archivo…</p>}
      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}

      {vista && (
        <div className="flex flex-col gap-6">
          <p className="text-sm text-ink-primary">
            Vista previa: {vista.nuevas.length} nuevas, {vista.actualizadas.length} actualizadas. Nada se guarda hasta que confirmes.
          </p>
          <p className="text-[13px] text-ink-secondary">
            En las personas que ya existen, los datos clave del archivo se agregan a los datos clave existentes (no los reemplazan).
          </p>

          <Grupo titulo={`Ambiguas (${vista.ambiguas.length}): bloquean la importación`} alerta vacio={vista.ambiguas.length === 0}>
            {vista.ambiguas.map((a) => (
              <li key={a.nombre} className={FILA}>
                <span className="font-medium text-ink-primary">{a.nombre}</span> coincide con
                <span className="mx-1.5 inline-flex flex-wrap gap-1.5 align-middle">
                  {a.candidatos.map((c) => (
                    <span key={c} className="rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
                      {c}
                    </span>
                  ))}
                </span>
                Cambia el nombre en el archivo o en el directorio.
              </li>
            ))}
          </Grupo>

          <Grupo titulo={`Ciclos (${vista.ciclos.length}): bloquean la importación`} alerta vacio={vista.ciclos.length === 0}>
            {vista.ciclos.map((c) => (
              <li key={c.join("|")} className={FILA}>
                {[...c, c[0]].join(" → ")}
              </li>
            ))}
          </Grupo>

          <Grupo titulo={`Jefes no encontrados (${vista.jefesNoEncontrados.length}): las nuevas quedan sin jefe y las existentes conservan el actual`} vacio={vista.jefesNoEncontrados.length === 0}>
            {vista.jefesNoEncontrados.map((j) => (
              <li key={j.nombre} className={FILA}>
                <span className="font-medium text-ink-primary">{j.nombre}</span> reporta a «{j.reporta_a}», que no está en el archivo ni en el directorio.
                {j.conservaJefe ? " Se conserva su jefe actual." : " Se importa sin jefe."}
              </li>
            ))}
          </Grupo>

          <Grupo titulo={`Nuevas (${vista.nuevas.length})`} vacio={vista.nuevas.length === 0}>
            {vista.nuevas.map((n) => (
              <li key={n.linea} className={FILA}>
                <span className="font-medium text-ink-primary">{n.nombre}</span>
                {n.cargo && <span className="ml-2 text-ink-secondary">{n.cargo}</span>}
              </li>
            ))}
          </Grupo>

          <Grupo titulo={`Actualizadas (${vista.actualizadas.length})`} vacio={vista.actualizadas.length === 0}>
            {vista.actualizadas.map((n) => (
              <li key={n.linea} className={FILA}>
                <span className="font-medium text-ink-primary">{n.nombre}</span>
                {n.actual !== n.nombre && ` (en el directorio: ${n.actual})`}
              </li>
            ))}
          </Grupo>

          <Grupo titulo={`Líneas con errores (${vista.errores.length}): se omiten`} vacio={vista.errores.length === 0}>
            {vista.errores.map((e) => (
              <li key={`${e.linea}-${e.mensaje}`} className={FILA}>
                Línea {e.linea}: {e.mensaje}
              </li>
            ))}
          </Grupo>

          <div>
            <button
              type="button"
              onClick={importar}
              disabled={bloqueado || pendiente}
              className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
            >
              {pendiente ? "Importando…" : `Importar ${vista.total} personas`}
            </button>
            {bloqueado && vista.total > 0 && (
              <p className="mt-2 text-[13px] text-ink-secondary">Resuelve las ambiguas y los ciclos para poder importar.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
