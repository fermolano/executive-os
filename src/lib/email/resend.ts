import "server-only";

export async function enviarCorreo(p: {
  para: string;
  asunto: string;
  html: string;
  texto: string;
}): Promise<void> {
  const llave = process.env.RESEND_API_KEY;
  const de = process.env.BRIEFING_FROM_EMAIL;
  if (!llave || !de) throw new Error("Falta RESEND_API_KEY o BRIEFING_FROM_EMAIL");
  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${llave}`, "content-type": "application/json" },
      body: JSON.stringify({ from: de, to: [p.para], subject: p.asunto, html: p.html, text: p.texto }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    // Sin causa ni mensaje original: podrían repetir la URL o el destinatario.
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new Error(timeout ? "Resend no respondió a tiempo (timeout 10 s)" : "Resend no se pudo contactar");
  }
  // Solo el estado: el cuerpo de la respuesta podría repetir el contenido o el destinatario.
  if (!res.ok) throw new Error(`Resend respondió ${res.status}`);
}
