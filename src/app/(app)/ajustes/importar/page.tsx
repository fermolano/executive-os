import Link from "next/link";
import { requerirAal2 } from "@/lib/auth/sesion";
import { FormularioImportar } from "./formulario";

export default async function PaginaImportar() {
  await requerirAal2();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/ajustes" className="text-[13px] font-medium text-brand hover:underline">
          Ajustes
        </Link>
        <h1 className="mt-1 text-[22px] font-bold tracking-[-0.02em] text-ink-primary">Importar organigrama</h1>
        <p className="mt-1 max-w-[60ch] text-[13px] text-ink-secondary">
          Sube un CSV con la plantilla. Antes de guardar verás qué se crea, qué se actualiza y qué hay que corregir.
        </p>
        <a
          href="/plantilla-organigrama.csv"
          download
          className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
        >
          Descargar plantilla
        </a>
      </div>
      <FormularioImportar />
    </div>
  );
}
