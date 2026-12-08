import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/db/server";
import { Enrolar } from "./enrolar";
import { FormularioCodigo } from "./formulario-codigo";

export default async function PaginaMfa() {
  const supabase = await crearClienteServidor();
  const { data: usuario } = await supabase.auth.getUser();
  if (!usuario.user) redirect("/login");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === "aal2") redirect("/hoy");

  const { data: factores } = await supabase.auth.mfa.listFactors();
  const factor = factores?.totp?.[0]; // solo factores verificados

  return (
    <main className="flex flex-1 items-center justify-center bg-bg-frame px-4 py-12">
      <div className="w-full max-w-sm rounded-xl border border-border-subtle bg-bg-surface p-8">
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink-primary">
          {factor ? "Verificación en dos pasos" : "Activa la verificación en dos pasos"}
        </h1>
        {factor ? (
          <>
            <p className="mt-2 text-sm text-ink-secondary">
              Escribe el código de tu app de autenticación.
            </p>
            <FormularioCodigo factorId={factor.id} />
          </>
        ) : (
          <Enrolar />
        )}
      </div>
    </main>
  );
}
