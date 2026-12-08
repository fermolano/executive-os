export type FilaArbol = { id: string; nombre: string; cargo: string; jefe_id: string | null };

export type NodoArbol = {
  id: string;
  nombre: string;
  cargo: string;
  hijos: NodoArbol[];
};

const comparar = (a: string, b: string) => a.localeCompare(b, "es", { sensitivity: "base" });

// Devuelve los reportes (en cascada) de `raizId`; la raíz la pinta quien llama.
// Recorre desde la raíz, así que los huérfanos y los ciclos ajenos a ella no aparecen.
export function construirArbol(filas: FilaArbol[], raizId: string): NodoArbol[] {
  const hijosDe = new Map<string, FilaArbol[]>();
  for (const f of filas) {
    if (f.jefe_id === null) continue;
    const lista = hijosDe.get(f.jefe_id) ?? [];
    lista.push(f);
    hijosDe.set(f.jefe_id, lista);
  }

  const visitados = new Set<string>([raizId]);
  const armar = (jefeId: string): NodoArbol[] =>
    (hijosDe.get(jefeId) ?? [])
      .filter((f) => !visitados.has(f.id))
      .sort((a, b) => comparar(a.nombre, b.nombre))
      .map((f) => {
        visitados.add(f.id);
        return { id: f.id, nombre: f.nombre, cargo: f.cargo, hijos: armar(f.id) };
      });

  return armar(raizId);
}
