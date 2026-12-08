"use client";

import { AlertCircle, Plus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { crearPreguntaAccion, responderPreguntaAccion } from "@/app/(app)/preguntas/actions";
import { Avatar } from "@/components/persona/fila-persona";
import { fechaCorta, fechaEnZona } from "@/lib/fechas";
import type { Pregunta } from "@/lib/services/preguntas";
import { cn } from "@/lib/utils";
import { BOTON_BLANCO, BOTON_MARCA, CAMPO, ETIQUETA, FOCO } from "./estilos";
import { ChipsFiltro, Pestanas, SelectFiltro } from "./filtros";
import { Hoja } from "./hoja";

type Persona = { id: string; nombre: string; area: string };
type Pestana = "Abiertas" | "Respondidas" | "Todas";

export function PreguntasVista({ preguntas, personas, hoy, zona }: { preguntas: Pregunta[]; personas: Persona[]; hoy: string; zona: string }) {
  const [pestana, setPestana] = useState<Pestana>("Abiertas");
  const [area, setArea] = useState("");
  const [personaId, setPersonaId] = useState("");
  const [creando, setCreando] = useState(false);
  const [respondiendo, setRespondiendo] = useState<Pregunta | null>(null);

  const nombres = useMemo(() => new Map(personas.map((p) => [p.id, p.nombre])), [personas]);
  const areas = useMemo(
    () =>
      [...new Set([...personas.map((p) => p.area), ...preguntas.map((q) => q.area)].map((a) => a.trim()).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, "es"),
      ),
    [personas, preguntas],
  );

  const cuenta = {
    Abiertas: preguntas.filter((q) => q.estado === "Abierta").length,
    Respondidas: preguntas.filter((q) => q.estado === "Respondida").length,
    Todas: preguntas.length,
  };

  const visibles = preguntas.filter((q) => {
    if (pestana === "Abiertas" && q.estado !== "Abierta") return false;
    if (pestana === "Respondidas" && q.estado !== "Respondida") return false;
    if (area && q.area !== area) return false;
    if (personaId && q.persona_id !== personaId) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">Preguntas</h1>
        <button type="button" onClick={() => setCreando(true)} className={BOTON_MARCA}>
          <Plus size={16} strokeWidth={1.75} aria-hidden /> Nueva pregunta
        </button>
      </div>

      <Pestanas
        etiqueta="Estado de las preguntas"
        valor={pestana}
        onCambio={setPestana}
        opciones={[
          { id: "Abiertas", texto: "Abiertas", cuenta: cuenta.Abiertas },
          { id: "Respondidas", texto: "Respondidas", cuenta: cuenta.Respondidas },
          { id: "Todas", texto: "Todas", cuenta: cuenta.Todas },
        ]}
      />

      <div className="flex flex-wrap items-end gap-4">
        {areas.length > 0 && <ChipsFiltro etiqueta="Filtrar por área" valor={area} opciones={areas} onCambio={setArea} />}
        <div className="w-full sm:w-64">
          <SelectFiltro
            etiqueta="Persona"
            valor={personaId}
            onCambio={setPersonaId}
            vacio="Todas las personas"
            opciones={personas.map((p) => ({ id: p.id, texto: p.nombre }))}
          />
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="text-sm text-ink-secondary">
          {preguntas.length === 0
            ? "Aún no hay preguntas. Anota la primera con “Nueva pregunta” o captúrala dictando."
            : pestana === "Abiertas" && !area && !personaId
              ? "No tienes preguntas abiertas. Estás al día."
              : "Ninguna pregunta coincide con estos filtros."}
        </p>
      ) : (
        <ul className="flex flex-col">
          {visibles.map((q) => (
            <li key={q.id} className="group flex flex-wrap items-center gap-3 border-b border-border-subtle py-2 last:border-b-0">
              {q.es_critica && q.estado === "Abierta" ? (
                <AlertCircle size={18} strokeWidth={1.75} aria-label="Crítica" className="shrink-0 text-status-danger" />
              ) : (
                <span aria-hidden className="size-[18px] shrink-0" />
              )}
              {q.persona_id && <Avatar nombre={nombres.get(q.persona_id) ?? "?"} />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink-primary">{q.tema}</span>
                <span className="flex items-center gap-2 text-[13px] text-ink-muted">
                  {q.persona_id && nombres.get(q.persona_id) && <span className="shrink-0">{nombres.get(q.persona_id)}</span>}
                  {q.area && <span className="shrink-0 rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-medium">{q.area}</span>}
                  {q.pregunta && <span className="min-w-0 truncate">{q.pregunta}</span>}
                </span>
              </span>
              {q.estado === "Respondida" ? (
                <span className="text-xs font-medium text-status-ok">Respondida</span>
              ) : (
                <button type="button" onClick={() => setRespondiendo(q)} className={BOTON_BLANCO}>
                  Responder
                </button>
              )}
              <span className="w-16 text-right text-[13px] tabular-nums text-ink-muted" title={fechaEnZona(q.created_at, zona)}>
                {fechaCorta(fechaEnZona(q.created_at, zona), hoy)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <HojaCrear abierto={creando} onCerrar={() => setCreando(false)} personas={personas} areas={areas} />
      <HojaResponder pregunta={respondiendo} onCerrar={() => setRespondiendo(null)} nombre={respondiendo?.persona_id ? nombres.get(respondiendo.persona_id) : undefined} />
    </div>
  );
}

function HojaCrear({ abierto, onCerrar, personas, areas }: { abierto: boolean; onCerrar: () => void; personas: Persona[]; areas: string[] }) {
  const [enCurso, empezar] = useTransition();
  const [error, setError] = useState("");

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const f = new FormData(formulario);
    empezar(async () => {
      const r = await crearPreguntaAccion({
        tema: String(f.get("tema") ?? ""),
        pregunta: String(f.get("pregunta") ?? ""),
        area: String(f.get("area") ?? ""),
        persona_id: String(f.get("persona") ?? "") || null,
        es_critica: f.get("critica") === "on",
      });
      if (r.ok) {
        toast.success("Pregunta guardada");
        formulario.reset();
        setError("");
        onCerrar();
      } else {
        setError(r.error);
        toast.error(r.error);
      }
    });
  }

  return (
    <Hoja abierto={abierto} onCambio={(a) => !a && onCerrar()} titulo="Nueva pregunta" descripcion="Anótala rápido; puedes completarla después.">
      <form onSubmit={enviar} className="flex flex-col gap-3">
        <label className={ETIQUETA}>
          Tema
          <input name="tema" required maxLength={200} className={CAMPO} />
        </label>
        <label className={ETIQUETA}>
          Pregunta
          <textarea name="pregunta" maxLength={2000} rows={3} className={cn(CAMPO, "h-auto py-2")} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={ETIQUETA}>
            Área
            <input name="area" list="areas-preguntas" maxLength={120} placeholder="General" className={CAMPO} />
            <datalist id="areas-preguntas">
              {areas.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </label>
          <label className={ETIQUETA}>
            Persona
            <select name="persona" defaultValue="" className={CAMPO}>
              <option value="">Sin persona</option>
              {personas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink-primary">
          <input type="checkbox" name="critica" className={cn("size-4 accent-[--brand]", FOCO)} />
          Es crítica
        </label>
        {error && (
          <p role="alert" className="text-[13px] text-status-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCerrar} className={BOTON_BLANCO}>
            Cancelar
          </button>
          <button type="submit" disabled={enCurso} className={BOTON_MARCA}>
            {enCurso ? "Guardando…" : "Guardar pregunta"}
          </button>
        </div>
      </form>
    </Hoja>
  );
}

function HojaResponder({ pregunta, onCerrar, nombre }: { pregunta: Pregunta | null; onCerrar: () => void; nombre?: string }) {
  return (
    <Hoja
      abierto={pregunta !== null}
      onCambio={(a) => !a && onCerrar()}
      titulo={pregunta?.tema ?? "Responder"}
      descripcion={
        nombre || pregunta?.pregunta ? (
          <span className="flex flex-col gap-0.5">
            {nombre && <span className="font-medium text-ink-primary">{nombre}</span>}
            {pregunta?.pregunta && <span>{pregunta.pregunta}</span>}
          </span>
        ) : (
          "Escribe la respuesta."
        )
      }
    >
      {pregunta && <FormularioRespuesta key={pregunta.id} id={pregunta.id} onCerrar={onCerrar} />}
    </Hoja>
  );
}

function FormularioRespuesta({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const [enCurso, empezar] = useTransition();
  const [error, setError] = useState("");

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const respuesta = String(new FormData(e.currentTarget).get("respuesta") ?? "");
    empezar(async () => {
      const r = await responderPreguntaAccion(id, respuesta);
      if (r.ok) {
        toast.success("Respuesta guardada");
        onCerrar();
      } else {
        setError(r.error);
        toast.error(r.error);
      }
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <label className={ETIQUETA}>
        Respuesta
        <textarea name="respuesta" required maxLength={4000} rows={5} className={cn(CAMPO, "h-auto py-2")} />
      </label>
      {error && (
        <p role="alert" className="text-[13px] text-status-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCerrar} className={BOTON_BLANCO}>
          Cancelar
        </button>
        <button type="submit" disabled={enCurso} className={BOTON_MARCA}>
          {enCurso ? "Guardando…" : "Guardar respuesta"}
        </button>
      </div>
    </form>
  );
}
