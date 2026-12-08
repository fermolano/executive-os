import Link from "next/link";
import { crearClienteServidor } from "@/lib/db/server";
import { hoyEn } from "@/lib/fechas";
import { Directorio } from "@/components/persona/directorio";
import { ArbolOrganigrama, type AlertasNodo } from "@/components/persona/arbol-organigrama";
import { FOCO } from "@/components/persona/fila-persona";
import { BotonNuevaPersona, type OpcionJefe } from "@/components/persona/form-persona";
import {
  construirArbol,
  contarDelegadosVencidosPorPersona,
  diasHastaCumpleanos,
  listarPersonas,
  obtenerFilasOrganigrama,
  obtenerYo,
} from "@/lib/services/personas";
import { cn } from "@/lib/utils";

type Params = { vista?: string; inactivos?: string };

function Pestana({ href, activa, children }: { href: string; activa: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      role="tab"
      aria-selected={activa}
      className={cn(
        "-mb-px flex h-10 items-center border-b-2 px-3 text-sm transition-colors duration-150",
        activa ? "border-brand font-medium text-ink-primary" : "border-transparent text-ink-secondary hover:text-ink-primary",
        FOCO,
      )}
    >
      {children}
    </Link>
  );
}

export default async function PaginaPersonas({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const vista = params.vista === "organigrama" ? "organigrama" : "directorio";
  const inactivos = params.inactivos === "1";

  const db = await crearClienteServidor();
  const [yo, personas] = await Promise.all([obtenerYo(db), listarPersonas(db, { incluirInactivos: inactivos })]);

  const jefes: OpcionJefe[] = [
    ...(yo ? [{ id: yo.id, nombre: yo.nombre, esYo: true }] : []),
    ...personas.filter((p) => p.activo).map((p) => ({ id: p.id, nombre: p.nombre, esYo: false })),
  ];

  let organigrama: React.ReactNode = null;
  if (vista === "organigrama") {
    if (!yo) {
      organigrama = <p className="text-sm text-ink-secondary">Aún no hay nodo raíz. Cierra sesión y vuelve a entrar para crearlo.</p>;
    } else {
      const [filas, vencidos, zona] = await Promise.all([
        obtenerFilasOrganigrama(db),
        contarDelegadosVencidosPorPersona(db),
        db.from("ajustes_usuario").select("zona_horaria").maybeSingle(),
      ]);
      const hoy = hoyEn(zona.data?.zona_horaria ?? "America/Bogota");
      const alertas: Record<string, AlertasNodo> = {};
      for (const f of filas) {
        alertas[f.id] = {
          vencidos: vencidos[f.id] ?? 0,
          cumpleDias: diasHastaCumpleanos(f.cumpleanos_mes, f.cumpleanos_dia, hoy),
        };
      }
      organigrama = <ArbolOrganigrama raiz={yo} arbol={construirArbol(filas, yo.id)} alertas={alertas} />;
    }
  }

  const base = (v: string, i: boolean) => `/personas?vista=${v}${i ? "&inactivos=1" : ""}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">Personas</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/ajustes/importar"
            className={cn("flex min-h-11 items-center px-2 text-[13px] font-medium text-brand hover:underline", FOCO)}
          >
            Importar CSV
          </Link>
          <BotonNuevaPersona jefes={jefes} />
        </div>
      </div>

      <div role="tablist" aria-label="Vista" className="flex items-center gap-1 border-b border-border-subtle">
        <Pestana href={base("directorio", inactivos)} activa={vista === "directorio"}>
          Directorio
        </Pestana>
        <Pestana href={base("organigrama", inactivos)} activa={vista === "organigrama"}>
          Organigrama
        </Pestana>
        {vista === "directorio" && (
          <Link
            href={base("directorio", !inactivos)}
            className={cn("ml-auto flex min-h-11 items-center px-2 text-[13px] font-medium text-brand hover:underline", FOCO)}
          >
            {inactivos ? "Ocultar inactivos" : "Mostrar inactivos"}
          </Link>
        )}
      </div>

      {vista === "directorio" ? <Directorio personas={personas} /> : organigrama}
    </div>
  );
}
