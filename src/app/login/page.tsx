import { FormularioLogin } from "./formulario";

export default function PaginaLogin() {
  return (
    <main className="flex flex-1 items-center justify-center bg-bg-frame px-4 py-12">
      <div className="w-full max-w-sm rounded-lg border border-border-subtle bg-bg-surface p-8">
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink-primary">
          Executive OS
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">Entra con tu correo y contraseña.</p>
        <FormularioLogin />
      </div>
    </main>
  );
}
