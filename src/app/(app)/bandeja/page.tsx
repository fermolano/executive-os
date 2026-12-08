import { ListaCapturas } from "@/components/bandeja/lista-capturas";
import { requerirAal2 } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/db/server";
import { cargarRegistros, listarCapturasBandeja } from "@/lib/services/bandeja";
import { zonaDelUsuario } from "@/lib/services/hoy";
import { listarPersonas } from "@/lib/services/personas";

export default async function PaginaBandeja() {
  const usuario = await requerirAal2();
  const db = await crearClienteServidor();
  const [capturas, personas, zona] = await Promise.all([
    listarCapturasBandeja(db),
    listarPersonas(db),
    zonaDelUsuario(usuario.id),
  ]);
  const registros = await cargarRegistros(db, capturas);
  const porAprobar = capturas.filter((c) => c.estado === "pendiente_aprobacion").length;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink-primary">Bandeja</h1>
        {porAprobar > 0 && (
          <p className="text-[13px] text-ink-secondary">
            Tienes <span data-num>{porAprobar}</span> {porAprobar === 1 ? "anotación" : "anotaciones"} por aprobar. Nada se guarda hasta que apruebes.
          </p>
        )}
      </div>
      <ListaCapturas
        capturas={capturas}
        personas={personas.map((p) => ({ id: p.id, nombre: p.nombre, cargo: p.cargo }))}
        registros={registros}
        zona={zona}
      />
    </div>
  );
}
