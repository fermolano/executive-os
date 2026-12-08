// Atajos de una letra (C, A, D): solo cuando no se está escribiendo ni hay un diálogo abierto.
export function escribiendo(destino: unknown): boolean {
  const el = destino as { tagName?: string; isContentEditable?: boolean } | null;
  if (!el) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable === true;
}

export function atajoLibre(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return false;
  if (escribiendo(e.target)) return false;
  return !document.querySelector("dialog[open]");
}
