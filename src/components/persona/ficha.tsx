import { AlertCircle, Bell, Cake, CalendarDays, CircleHelp, Send, SquareCheck, Users } from "lucide-react";
import Link from "next/link";
import { fechaCorta, sumarDias } from "@/lib/fechas";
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
import { Avatar, CargoArea, Chip, FOCO } from "./fila-persona";

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const TIPO_NOTA: Record<string, string> = { Personal: "Dato personal", Reunion_1a1: "Reunión 1 a 1", Nota_Rapida: "Nota rápida" };
// Cumpleaños dentro de esta ventana (días) suben al panel Hoy; coincide con la ventana de alertas de la cascada.
const VENTANA_CUMPLE = 7;
const ICONO = { size: 16, strokeWidth: 1.75, "aria-hidden": true } as const;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function primerNombre(nombre: string): string {
  return nombre.split(/\s+/).find((t) => /^\p{L}/u.test(t)) ?? nombre;
}

function cuandoCumple(dias: number): string {
  return dias === 0 ? "Cumpleaños hoy" : dias === 1 ? "Cumpleaños mañana" : `Cumpleaños en ${dias} días`;
}

function Seccion({
  id,
  titulo,
  cuenta,
  accion,
  children,
}: {
  id: string;
  titulo: string;
  cuenta?: number;
  accion?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-t border-border-subtle pt-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={id} className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
          {titulo}
          {cuenta !== undefined && (
            <span className="rounded-md bg-bg-subtle px-1.5 py-0.5 text-xs font-medium text-ink-secondary tabular-nums">
              {cuenta}
              <span className="sr-only"> {cuenta === 1 ? "persona" : "personas"}</span>
            </span>
          )}
        </h2>
        {accion}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

// Estado y fecha juntos, pegados al texto que describen.
function ChipFecha({ semaforo, fecha, hoy }: { semaforo: string | null; fecha: string | null; hoy: string }) {
  if (!fecha) return null;
  const f = fechaCorta(fecha, hoy);
  if (semaforo === "Vencido") return <Chip tono="danger">Vencido {f}</Chip>;
  if (semaforo === "Próximo") return <Chip tono="warn">Vence {f}</Chip>;
  return (
    <span className="inline-flex items-center gap-1 text-[13px] text-ink-secondary tabular-nums">
      <CalendarDays size={14} strokeWidth={1.75} aria-hidden /> {cap(f)}
    </span>
  );
}

function FilaIcono({ icono, children }: { icono: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex min-h-11 items-start gap-3 py-2 text-sm">
      <span className="mt-0.5 shrink-0">{icono}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">{children}</div>
    </li>
  );
}

type Items = {
  preguntas: PreguntaFicha[];
  pendientes: PendienteFicha[];
  delegados: DelegadoFicha[];
};

const hayItems = (i: Items) => i.preguntas.length + i.pendientes.length + i.delegados.length > 0;
const hayAlerta = (m: MiembroEquipo) =>
  (m.dias_cumpleanos !== null && m.dias_cumpleanos <= VENTANA_CUMPLE) || hayItems(m) || m.recordatorios.length > 0;

function FilaTema({ icono, etiqueta, children }: { icono: React.ReactNode; etiqueta: string; children: React.ReactNode }) {
  return (
    <FilaIcono
      icono={
        <span className="text-ink-muted">
          {icono}
          <span className="sr-only">{etiqueta}: </span>
        </span>
      }
    >
      {children}
    </FilaIcono>
  );
}

function ListaItems({ items, hoy }: { items: Items; hoy: string }) {
  return (
    <ul className="divide-y divide-border-subtle">
      {items.delegados.map((d) => (
        <FilaTema key={d.id} icono={<Send {...ICONO} />} etiqueta="Delegado">
          <span className="text-ink-primary">{d.tarea}</span>
          <ChipFecha semaforo={d.semaforo} fecha={d.fecha_limite} hoy={hoy} />
        </FilaTema>
      ))}
      {items.preguntas.map((q) => (
        <FilaTema key={q.id} icono={<CircleHelp {...ICONO} />} etiqueta="Pregunta">
          <span className="text-ink-primary">{q.pregunta}</span>
          {q.es_critica && (
            <Chip tono="danger">
              <AlertCircle size={14} strokeWidth={1.75} aria-hidden /> Crítica
            </Chip>
          )}
        </FilaTema>
      ))}
      {items.pendientes.map((t) => (
        <FilaTema key={t.id} icono={<SquareCheck {...ICONO} />} etiqueta="Pendiente">
          <span className="text-ink-primary">{t.titulo}</span>
          {t.prioridad === "Alta" && <Chip tono="warn">Prioridad alta</Chip>}
          <ChipFecha semaforo={t.fecha_limite && t.fecha_limite < hoy ? "Vencido" : null} fecha={t.fecha_limite} hoy={hoy} />
        </FilaTema>
      ))}
    </ul>
  );
}

function BloqueMiembro({ m, hoy }: { m: MiembroEquipo; hoy: string }) {
  const esN1 = m.profundidad === 1;
  return (
    <div className="py-3" style={{ paddingLeft: (m.profundidad - 1) * 20 }}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Avatar nombre={m.nombre} />
        <Link href={`/personas/${m.persona_id}`} className={cn("text-sm font-medium text-ink-primary hover:underline", FOCO)}>
          {m.nombre}
        </Link>
        <span className="text-[13px] text-ink-muted">
          <CargoArea cargo={m.cargo} area={m.area} />
        </span>
        {m.dias_cumpleanos !== null && m.dias_cumpleanos <= VENTANA_CUMPLE && (
          <Chip tono="brand">
            <Cake size={14} strokeWidth={1.75} aria-hidden /> {cuandoCumple(m.dias_cumpleanos)}
          </Chip>
        )}
        {!esN1 && (
          <Link
            href={`/personas/${m.persona_id}`}
            className={cn("inline-flex min-h-11 items-center text-[13px] font-medium text-brand hover:underline sm:min-h-8", FOCO)}
          >
            Expandir árbol
          </Link>
        )}
      </div>
      {esN1 && m.datos_clave.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5 pl-9">
          <span className="sr-only">Datos clave: </span>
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
              <FilaTema key={r.id} icono={<Bell {...ICONO} />} etiqueta="Recordatorio">
                <span className="text-ink-primary">{r.motivo}</span>
                <ChipFecha semaforo={r.fecha_objetivo < hoy ? "Vencido" : null} fecha={r.fecha_objetivo} hoy={hoy} />
              </FilaTema>
            ))}
          </ul>
        )}
        {esN1 && m.ultima_nota && <p className="mt-1 truncate text-[13px] text-ink-muted">Última nota: {m.ultima_nota}</p>}
      </div>
    </div>
  );
}

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-4">
      <dt className="pt-0.5 text-[13px] font-medium text-ink-secondary">{titulo}</dt>
      <dd className="flex min-w-0 flex-col gap-2 text-sm text-ink-primary">{children}</dd>
    </div>
  );
}

type AlertaEquipo = {
  clave: string;
  miembro: { id: string; nombre: string };
  texto: string;
  semaforo: string | null;
  fecha: string | null;
  critica: boolean;
};

function alertasDelEquipo(equipo: MiembroEquipo[]): AlertaEquipo[] {
  const delegados: AlertaEquipo[] = [];
  const preguntas: AlertaEquipo[] = [];
  for (const m of equipo) {
    const miembro = { id: m.persona_id, nombre: m.nombre };
    for (const d of m.delegados) {
      if (d.semaforo === "Vencido" || d.semaforo === "Próximo") {
        delegados.push({ clave: `d-${d.id}`, miembro, texto: d.tarea ?? "", semaforo: d.semaforo, fecha: d.fecha_limite, critica: false });
      }
    }
    for (const q of m.preguntas) {
      if (q.es_critica) {
        preguntas.push({ clave: `q-${q.id}`, miembro, texto: q.pregunta, semaforo: null, fecha: null, critica: true });
      }
    }
  }
  const orden = (a: AlertaEquipo) => (a.semaforo === "Vencido" ? 0 : 1);
  return [...delegados.sort((a, b) => orden(a) - orden(b)), ...preguntas];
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
  const nombre = primerNombre(p.nombre);

  const cumpleEnHoy = p.dias_cumpleanos !== null && p.dias_cumpleanos <= VENTANA_CUMPLE;
  // Recordatorios que ya piden atención: vencidos, de hoy o dentro de su ventana de aviso.
  const enVentana = (r: RecordatorioFicha) => sumarDias(r.fecha_objetivo, -r.dias_anticipacion) <= hoy;
  const recordatoriosHoy = t.recordatorios.filter(enVentana);
  const recordatoriosProximos = t.recordatorios.filter((r) => !enVentana(r));
  const alertasEquipo = alertasDelEquipo(equipo);
  const hayHoy = cumpleEnHoy || recordatoriosHoy.length > 0 || alertasEquipo.length > 0;

  return (
    <article className="flex max-w-[720px] flex-col gap-8">
      <header className="flex flex-wrap items-start gap-4">
        <Avatar nombre={p.nombre} tamano={48} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">{p.nombre}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-secondary">
            <CargoArea cargo={p.cargo} area={p.area} vacio={p.categoria} />
            {!p.activo && <Chip>Inactivo</Chip>}
          </div>
          {jefe && (
            <p className="mt-2 text-[13px] text-ink-secondary">
              Reporta a{" "}
              <Link href={`/personas/${jefe.id}`} className={cn("font-medium text-brand hover:underline", FOCO)}>
                {jefe.nombre}
              </Link>
            </p>
          )}
          {!cumpleEnHoy && p.cumpleanos_dia !== null && p.cumpleanos_mes !== null && (
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-muted">
              <Cake size={14} strokeWidth={1.75} aria-hidden /> Cumpleaños {p.cumpleanos_dia} {MESES_CORTOS[p.cumpleanos_mes - 1]}
            </p>
          )}
        </div>
        {acciones}
      </header>

      {hayHoy && (
        <section aria-labelledby="hoy" className="rounded-r-lg border-l-[3px] border-brand bg-bg-subtle px-4 py-3">
          <h2 id="hoy" className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
            Hoy
          </h2>
          <ul className="mt-1 divide-y divide-border-subtle">
            {cumpleEnHoy && p.dias_cumpleanos !== null && (
              <FilaIcono icono={<Cake {...ICONO} className="text-brand" />}>
                <span className="font-medium text-ink-primary">{cuandoCumple(p.dias_cumpleanos)}</span>
                {p.cumpleanos_dia !== null && p.cumpleanos_mes !== null && (
                  <Chip tono="brand">
                    {p.cumpleanos_dia} {MESES_CORTOS[p.cumpleanos_mes - 1]}
                  </Chip>
                )}
              </FilaIcono>
            )}
            {recordatoriosHoy.map((r) => (
              <FilaIcono key={r.id} icono={<Bell {...ICONO} className="text-ink-secondary" />}>
                <span className="text-ink-primary">
                  <span className="sr-only">Recordatorio: </span>
                  {r.motivo}
                </span>
                <ChipFecha semaforo={r.fecha_objetivo < hoy ? "Vencido" : null} fecha={r.fecha_objetivo} hoy={hoy} />
                {editable && <BotonHecho id={r.id} personaId={p.id} />}
              </FilaIcono>
            ))}
            {alertasEquipo.map((a) => (
              <FilaIcono
                key={a.clave}
                icono={
                  <Users {...ICONO} className={a.semaforo === "Vencido" || a.critica ? "text-status-danger" : "text-status-warn"} />
                }
              >
                <span className="text-ink-primary">
                  <Link href={`/personas/${a.miembro.id}`} className={cn("font-medium hover:underline", FOCO)}>
                    {a.miembro.nombre}
                  </Link>
                  , de su equipo: {a.texto}
                </span>
                {a.critica ? (
                  <Chip tono="danger">
                    <AlertCircle size={14} strokeWidth={1.75} aria-hidden /> Crítica
                  </Chip>
                ) : (
                  <ChipFecha semaforo={a.semaforo} fecha={a.fecha} hoy={hoy} />
                )}
              </FilaIcono>
            ))}
          </ul>
        </section>
      )}

      <Seccion id="contigo" titulo="Contigo">
        {hayItems(t) ? (
          <ListaItems items={t} hoy={hoy} />
        ) : (
          <p className="py-2 text-sm text-ink-secondary">Sin pendientes, preguntas ni delegados abiertos.</p>
        )}
      </Seccion>

      <Seccion
        id="equipo"
        titulo="Su equipo"
        cuenta={incluirEquipo ? visibles.length : undefined}
        accion={editable ? <InterruptorEquipo incluir={incluirEquipo} /> : undefined}
      >
        {!incluirEquipo ? (
          <p className="py-2 text-sm text-ink-secondary">Equipo oculto.</p>
        ) : visibles.length === 0 ? (
          <p className="py-2 text-sm text-ink-secondary">Sin equipo a cargo.</p>
        ) : (
          <div className="divide-y divide-border-subtle">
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
      </Seccion>

      <Seccion id="sobre" titulo={`Sobre ${nombre}`}>
        <dl className="divide-y divide-border-subtle">
          {p.datos_clave.length > 0 && (
            <Dato titulo="Datos clave">
              <div className="flex flex-wrap gap-1.5">
                {p.datos_clave.map((d) => (
                  <Chip key={d}>{d}</Chip>
                ))}
              </div>
            </Dato>
          )}
          {p.apodos_descriptores && (
            <Dato titulo="También le dicen">
              <p>{p.apodos_descriptores}</p>
            </Dato>
          )}
          {p.resumen_personal && (
            <Dato titulo="Resumen">
              <p>{p.resumen_personal}</p>
            </Dato>
          )}
          <Dato titulo="Recordatorios">
            {recordatoriosProximos.length === 0 ? (
              <p className="text-ink-secondary">Sin recordatorios próximos.</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {recordatoriosProximos.map((r) => (
                  <li key={r.id} className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 py-1.5">
                    <Bell size={16} strokeWidth={1.75} className="shrink-0 text-ink-muted" aria-hidden />
                    <span className="text-ink-primary">{r.motivo}</span>
                    <ChipFecha semaforo={null} fecha={r.fecha_objetivo} hoy={hoy} />
                    {r.recurrencia === "Anual" && <Chip>Cada año</Chip>}
                    {editable && <BotonHecho id={r.id} personaId={p.id} />}
                  </li>
                ))}
              </ul>
            )}
            {editable && (
              <div>
                <FormRecordatorio personaId={p.id} />
              </div>
            )}
          </Dato>
          <Dato titulo="Notas">
            {t.notas_recientes.length === 0 ? (
              <p className="text-ink-secondary">Sin notas.</p>
            ) : (
              <ol className="flex flex-col">
                {t.notas_recientes.map((n) => (
                  <li key={n.id} className="flex gap-3 border-l border-border-subtle py-2 pl-3">
                    <span className="w-16 shrink-0 text-[13px] text-ink-secondary tabular-nums">{fechaCorta(n.fecha, hoy)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium text-ink-muted">{TIPO_NOTA[n.tipo] ?? n.tipo}</span>
                      <span className="block whitespace-pre-line text-ink-primary">{n.nota}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {editable && (
              <div>
                <FormNota personaId={p.id} />
              </div>
            )}
          </Dato>
        </dl>
      </Seccion>
    </article>
  );
}
