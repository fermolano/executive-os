import { Toaster } from "sonner";
import { CajaCaptura } from "@/components/captura/caja-captura";
import { BusquedaCmdk } from "@/components/shell/busqueda-cmdk";
import { BottomNav } from "@/components/shell/bottom-nav";
import { EncabezadoMovil } from "@/components/shell/encabezado-movil";
import { Sidebar } from "@/components/shell/sidebar";
import { requerirAal2 } from "@/lib/auth/sesion";
import { obtenerContadores } from "@/lib/services/contadores";

// Las Server Actions de captura clasifican con after(): hay que dar margen al LLM (timeout 22 s x 2).
export const maxDuration = 60;

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const usuario = await requerirAal2();
  const contadores = await obtenerContadores();
  const meta = usuario.user_metadata as { full_name?: string } | undefined;
  const nombre = meta?.full_name?.trim() || usuario.email?.split("@")[0] || "Yo";

  return (
    <div className="flex min-h-screen flex-1 bg-bg-frame">
      <Sidebar nombre={nombre} contadores={contadores} />
      <main className="min-w-0 flex-1 bg-bg-surface pb-20 lg:rounded-tl-[10px] lg:pb-0">
        <EncabezadoMovil />
        <div className="mx-auto w-full max-w-[1200px] px-6 py-8 md:px-8">{children}</div>
      </main>
      <BottomNav contadores={contadores} />
      <CajaCaptura />
      <BusquedaCmdk />
      <Toaster position="bottom-right" />
    </div>
  );
}
