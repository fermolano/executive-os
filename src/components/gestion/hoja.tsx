"use client";

import { Drawer } from "vaul";

// Hoja inferior (vaul) para detalles y formularios, también en escritorio.
export function Hoja({
  abierto,
  onCambio,
  titulo,
  descripcion,
  children,
}: {
  abierto: boolean;
  onCambio: (abierto: boolean) => void;
  titulo: string;
  descripcion: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Drawer.Root open={abierto} onOpenChange={onCambio}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-xl bg-bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_4px_12px_rgba(15,23,42,0.08)] outline-none">
          <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border-strong" />
          <Drawer.Title className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">{titulo}</Drawer.Title>
          <Drawer.Description className="mb-3 mt-1 text-[13px] text-ink-secondary">{descripcion}</Drawer.Description>
          <div className="overflow-y-auto">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
