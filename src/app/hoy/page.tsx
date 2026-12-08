import { cerrarSesion } from "@/app/login/actions";

export default function Hoy() {
  return (
    <main className="flex flex-1 flex-col bg-bg-frame">
      <div className="mx-auto w-full max-w-[1200px] flex-1 bg-bg-surface px-6 py-8 md:px-8">
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink-primary">Hoy</h1>
        <form action={cerrarSesion} className="mt-6">
          <button
            type="submit"
            className="h-9 rounded-lg border border-border-subtle bg-bg-surface px-3 text-sm font-medium text-ink-primary hover:bg-bg-subtle"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </main>
  );
}
