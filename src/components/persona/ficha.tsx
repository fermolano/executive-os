import { AlertCircle, Cake } from "lucide-react";
import Link from "next/link";
import { fechaCorta } from "@/lib/fechas";
import type {
  Cascada,
  DelegadoFicha,
  MiembroEquipo,
  PendienteFicha,
  PreguntaFicha,
  RecordatorioFicha,
} from "@/lib/services/personas";
import { cn } from "@/lib/utils";
import { FormNota, FormRecordatorio, BotonHecho, InterruptorEquipo } from "./ficha-acciones";
import { Avatar, Chip, FOCO } from "./fila-persona";

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const TIPO_NOTA: Record<string, string> = { Personal: "Dato personal", Reunion_1a1: "Reunión 1 a 1", Nota_Rapida: "Nota rápida" };

function TituloSeccion({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">{children}</h2>;
}

function ChipCumple({ dias, dia, mes }: { dias: number | null; dia: number | null; mes: number | null }) {
  if (dias === null || dia === null || mes === null) return null;
  const fecha = `${dia} ${MESES_CORTOS[mes - 1]}`;
  const cuando = dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`;
  return (
    <Chip tono={dias <= 7 ? "brand" : "neutro"}>
      <Cake size={14} strokeWidth={1.75} aria-hidden /> Cumpleaños {fecha} · {cuando}
    </Chip>
  );
}

function Fila({ icono, titulo, chip, derecha }: { icono?: React.ReactNode; titulo: string; chip?: React.ReactNode; derecha?: string }) {
  return (
    <li className="flex min-h-9 items-center gap-2 py-1.5 text-sm">
      {icono}
      <span className="min-w-0 flex-1 truncate text-ink-primary">{titulo}</span>
      {chip}
      {derecha && <span className="w-20 shrink-0 text-right text-[13px] text-ink-secondary tabular-nums">{derecha}</span>}
    </li>
  );
}

function ChipSemaforo({ semaforo }: { semaforo: string | null }) {
  const tono = semaforo === "Vencido" ? "danger" : semaforo === "Próximo" ? "warn" : "neutro";
  return <Chip tono={tono}>{semaforo ?? "A tiempo"}</Chip>;
}

type Items = {
  preguntas: PreguntaFicha[];
  pendientes: PendienteFicha[];
  delegados: DelegadoFicha[];
};

function ListaItems({ items, hoy }: { items: Items; hoy: string }) {
  return (
    <ul className="divide-y divide-border-subtle">
      {items.delegados.map((d) => (
        <Fila
          key={d.id}
          titulo={`Delegado: ${d.tarea ?? ""}`}
          chip={<ChipSemaforo semaforo={d.semaforo} />}
          derecha={d.fecha_limite ? fechaCorta(d.fecha_limite, hoy) : undefined}
        />
      ))}
      {items.preguntas.map((q) => (
        <Fila
          key={q.id}
          titulo={`Pregunta: ${q.pregunta}`}
          icono={
            q.es_critica ? (
              <AlertCircle size={16} strokeWidth={1.75} className="shrink-0 text-status-danger" aria-label="Crítica" />
            ) : undefined
          }
        />
      ))}
      {items.pendientes.map((t) => (
        <Fila
          key={t.id}
          titulo={`Pendiente: ${t.titulo}`}
          icono={
            t.prioridad === "Alta" ? (
              <span className="size-2 shrink-0 rounded-full bg-status-warn" role="img" aria-label="Prioridad alta" />
            ) : undefined
          }
          derecha={t.fecha_limite ? fechaCorta(t.fecha_limite, hoy) : undefined}
        />
      ))}
    </ul>
  );
}

const hayItems = (i: Items) => i.preguntas.length + i.pendientes.length + i.delegados.length > 0;
const hayAlerta = (m: MiembroEquipo) =>
  m.dias_cumpleanos !== null || hayItems(m) || m.recordatorios.length > 0;

function BloqueMiembro({ m, hoy }: { m: MiembroEquipo; hoy: string }) {
  const esN1 = m.profundidad === 1;
  return (
    <div className="py-3" style={{ paddingLeft: (m.profundidad - 1) * 20 }}>
      <div className="flex flex-wrap items-center gap-2">
        <Avatar nombre={m.nombre} />
        <Link href={`/personas/${m.persona_id}`} className={cn("text-sm font-medium text-ink-primary hover:underline", FOCO)}>
          {m.nombre}
        </Link>
        <span className="text-[13px] text-ink-muted">{[m.cargo, m.area].filter(Boolean).join(" · ")}</span>
        {m.dias_cumpleanos !== null && (
          <Chip tono="brand">
            <Cake size={14} strokeWidth={1.75} aria-hidden /> Cumpleaños {m.dias_cumpleanos === 0 ? "hoy" : `en ${m.dias_cumpleanos} días`}
          </Chip>
        )}
        {!esN1 && (
          <Link href={`/personas/${m.persona_id}`} className={cn("ml-auto text-[13px] font-medium text-brand hover:underline", FOCO)}>
            Expandir árbol
          </Link>
        )}
      </div>
      {esN1 && m.datos_clave.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5 pl-9">
          {m.datos_clave.map((d) => (
            <Chip key={d}>{d}</Chip>
          ))}
        </div>
      )}
      <div className="pl-9">
        <ListaItems items={m} hoy={hoy} />
        {m.recordatorios.length > 0 && (
          <ul>
            {m.recordatorios.map((r) => (
              <Fila key={r.id} titulo={`Recordatorio: ${r.motivo}`} derecha={fechaCorta(r.fecha_objetivo, hoy)} />
            ))}
          </ul>
        )}
        {esN1 && m.ultima_nota && <p className="mt-1 truncate text-[13px] text-ink-muted">Última nota: {m.ultima_nota}</p>}
      </div>
    </div>
  );
}

function Recordatorios({ lista, hoy, personaId }: { lista: RecordatorioFicha[]; hoy: string; personaId: string }) {
  if (lista.length === 0) return <p className="text-sm text-ink-secondary">Sin recordatorios pendientes.</p>;
  return (
    <ul className="divide-y divide-border-subtle">
      {lista.map((r) => (
        <li key={r.id} className="flex min-h-11 items-center gap-2 py-1.5 text-sm">
          <span className="min-w-0 flex-1 truncate text-ink-primary">{r.motivo}</span>
          {r.recurrencia === "Anual" && <Chip>Cada año</Chip>}
          <span className="w-20 shrink-0 text-right text-[13px] text-ink-secondary tabular-nums">{fechaCorta(r.fecha_objetivo, hoy)}</span>
          <BotonHecho id={r.id} personaId={personaId} />
        </li>
      ))}
    </ul>
  );
}

export function FichaPersona({
  data,
  jefe = null,
  acciones,
  incluirEquipo = true,
  editable = true,
}: {
  data: Cascada;
  jefe?: { id: string; nombre: string } | null;
  acciones?: React.ReactNode;
  incluirEquipo?: boolean;
  editable?: boolean;
}) {
  const { persona: p, temas_directos: t, equipo, fecha: hoy } = data;
  const visibles = equipo.filter((m) => m.profundidad === 1 || hayAlerta(m));
  const ocultos = equipo.length - visibles.length;

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start gap-4">
        <Avatar nombre={p.nombre} tamano={48} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">{p.nombre}</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {[p.cargo, p.area].filter(Boolean).join(" · ") || p.categoria}
            {!p.activo && " · Inactivo"}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink-secondary">
            {jefe && (
              <span>
                Jefe:{" "}
                <Link href={`/personas/${jefe.id}`} className={cn("font-medium text-brand hover:underline", FOCO)}>
                  {jefe.nombre}
                </Link>
              </span>
            )}
            <ChipCumple dias={p.dias_cumpleanos} dia={p.cumpleanos_dia} mes={p.cumpleanos_mes} />
          </div>
        </div>
        {acciones}
      </header>

      <section aria-labelledby="operativo">
        <div id="operativo">
          <TituloSeccion>Operativo directo</TituloSeccion>
        </div>
        {hayItems(t) ? (
          <ListaItems items={t} hoy={hoy} />
        ) : (
          <p className="mt-2 text-sm text-ink-secondary">Nada abierto con {p.nombre}. Buen momento para un 1-a-1.</p>
        )}
      </section>

      <section aria-labelledby="cascada">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div id="cascada">
            <TituloSeccion>Equipo en cascada</TituloSeccion>
          </div>
          {editable && <InterruptorEquipo incluir={incluirEquipo} />}
        </div>
        {!incluirEquipo ? (
          <p className="mt-2 text-sm text-ink-secondary">Equipo oculto. Activa «Incluir equipo» para verlo.</p>
        ) : visibles.length === 0 ? (
          <p className="mt-2 text-sm text-ink-secondary">{p.nombre} no tiene equipo a cargo.</p>
        ) : (
          <div className="mt-1 divide-y divide-border-subtle">
            {visibles.map((m) => (
              <BloqueMiembro key={m.persona_id} m={m} hoy={hoy} />
            ))}
            {ocultos > 0 && (
              <p className="py-3 text-[13px] text-ink-muted tabular-nums">
                {ocultos} {ocultos === 1 ? "persona más" : "personas más"} sin alertas.
              </p>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="quien" className="flex flex-col gap-6">
        <div id="quien">
          <TituloSeccion>Quién es quién</TituloSeccion>
        </div>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          {p.apodos_descriptores && (
            <div>
              <dt className="text-xs font-medium text-ink-secondary">Apodos y descriptores</dt>
              <dd className="mt-0.5 text-ink-primary">{p.apodos_descriptores}</dd>
            </div>
          )}
          {p.resumen_personal && (
            <div>
              <dt className="text-xs font-medium text-ink-secondary">Resumen</dt>
              <dd className="mt-0.5 text-ink-primary">{p.resumen_personal}</dd>
            </div>
          )}
        </dl>
        {p.datos_clave.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {p.datos_clave.map((d) => (
              <Chip key={d}>{d}</Chip>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-ink-primary">Recordatorios</h3>
          <Recordatorios lista={t.recordatorios} hoy={hoy} personaId={p.id} />
          {editable && <FormRecordatorio personaId={p.id} />}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-ink-primary">Notas</h3>
          {t.notas_recientes.length === 0 ? (
            <p className="text-sm text-ink-secondary">Aún no hay notas. Agrega lo que quieras recordar de {p.nombre}.</p>
          ) : (
            <ol className="flex flex-col">
              {t.notas_recientes.map((n) => (
                <li key={n.id} className="flex gap-3 border-l border-border-subtle py-2 pl-3 text-sm">
                  <span className="w-16 shrink-0 text-[13px] text-ink-secondary tabular-nums">{fechaCorta(n.fecha, hoy)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-medium text-ink-muted">{TIPO_NOTA[n.tipo] ?? n.tipo}</span>
                    <span className="block whitespace-pre-line text-ink-primary">{n.nota}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
          {editable && <FormNota personaId={p.id} />}
        </div>
      </section>
    </article>
  );
}
