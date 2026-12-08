import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { FichaPersona } from "@/components/persona/ficha";
import { FOCO } from "@/components/persona/fila-persona";
import { AccionesPersona, type OpcionJefe } from "@/components/persona/form-persona";
import { crearClienteServidor } from "@/lib/db/server";
import { listarPersonas, obtenerCascada, obtenerNombreJefe, obtenerYo } from "@/lib/services/personas";
import { cn } from "@/lib/utils";

export default async function PaginaPersona({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ equipo?: string }>;
}) {
  const { id } = await params;
  const { equipo } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const incluirEquipo = equipo !== "0";

  const db = await crearClienteServidor();
  const data = await obtenerCascada(db, id, incluirEquipo);
  if (!data || data.persona.es_yo) notFound();

  const [jefe, yo, personas] = await Promise.all([
    obtenerNombreJefe(db, data.persona.jefe_id),
    obtenerYo(db),
    listarPersonas(db),
  ]);
  const jefes: OpcionJefe[] = [
    ...(yo ? [{ id: yo.id, nombre: yo.nombre, esYo: true }] : []),
    ...personas.map((p) => ({ id: p.id, nombre: p.nombre, esYo: false })),
  ];
  // El jefe actual siempre debe ser una opción, aunque esté inactivo, para no borrarlo al guardar.
  if (jefe && !jefes.some((j) => j.id === jefe.id)) {
    jefes.push({ id: jefe.id, nombre: `${jefe.nombre} (inactivo)`, esYo: false });
  }

  return (
    <div className="flex flex-col gap-6">
      <Link href="/personas" className={cn("inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink-primary", FOCO)}>
        <ArrowLeft size={16} strokeWidth={1.75} aria-hidden /> Personas
      </Link>
      <FichaPersona
        data={data}
        jefe={jefe}
        incluirEquipo={incluirEquipo}
        acciones={<AccionesPersona persona={data.persona} jefes={jefes} />}
      />
    </div>
  );
}
