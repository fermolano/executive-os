function partesIso(fechaIso: string): [number, number, number] {
  const [anio, mes, dia] = fechaIso.split("-").map(Number);
  return [anio, mes, dia];
}

function aUtc(fechaIso: string): Date {
  const [anio, mes, dia] = partesIso(fechaIso);
  return new Date(Date.UTC(anio, mes - 1, dia, 12));
}

export function hoyEn(zona: string, ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(ahora);
  const valor = (tipo: string) =>
    partes.find((parte) => parte.type === tipo)?.value ?? "";
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
}

export function fechaCorta(fechaIso: string, hoyIso: string): string {
  const MS_POR_DIA = 86_400_000;
  const diferencia = Math.round(
    (aUtc(fechaIso).getTime() - aUtc(hoyIso).getTime()) / MS_POR_DIA,
  );
  if (diferencia === 0) return "hoy";
  if (diferencia === 1) return "mañana";
  if (diferencia === -1) return "ayer";
  const partes = new Intl.DateTimeFormat("es", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).formatToParts(aUtc(fechaIso));
  const dia = partes.find((parte) => parte.type === "day")?.value ?? "";
  const mes = (partes.find((parte) => parte.type === "month")?.value ?? "")
    .replace(/\.$/, "")
    .toLowerCase();
  return `${dia} ${mes}`;
}

export function diaSemana(fechaIso: string): string {
  return new Intl.DateTimeFormat("es", {
    timeZone: "UTC",
    weekday: "long",
  })
    .format(aUtc(fechaIso))
    .toLowerCase();
}

// Fecha (YYYY-MM-DD) de un instante ISO (timestamptz) en la zona del usuario.
export function fechaEnZona(iso: string, zona: string): string {
  return hoyEn(zona, new Date(iso));
}

// Fecha ISO desplazada n días (n puede ser negativo).
export function sumarDias(fechaIso: string, n: number): string {
  const d = aUtc(fechaIso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
