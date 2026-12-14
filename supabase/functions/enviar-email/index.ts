// Edge Function: envia por e-mail (Brevo, plano grátis: 300/dia) cada linha nova da tabela `notificacoes`.
// Chamada por um Database Webhook (INSERT em public.notificacoes) com o cabeçalho "x-segredo".
// Secrets: BREVO_API_KEY, REMETENTE_EMAIL, SITE_URL, WEBHOOK_SEGREDO.
// Publique com a verificação de JWT desligada: quem autoriza a chamada é o WEBHOOK_SEGREDO.
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

Deno.serve(async (req) => {
  const segredo = Deno.env.get("WEBHOOK_SEGREDO");
  if (!segredo || req.headers.get("x-segredo") !== segredo) return new Response("não autorizado", { status: 401 });
  const { record } = await req.json();
  if (!record?.email) return new Response("sem e-mail");
  const site = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");
  const link = record.link ? `<p><a href="${esc(site + record.link)}">Abrir no Patas Doadoras</a></p>` : "";
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": Deno.env.get("BREVO_API_KEY")!, "content-type": "application/json" },
    body: JSON.stringify({
      sender: { name: "Patas Doadoras", email: Deno.env.get("REMETENTE_EMAIL") },
      to: [{ email: record.email }],
      subject: record.titulo,
      htmlContent: `<p>${esc(record.texto ?? "")}</p>${link}`,
    }),
  });
  return new Response(r.ok ? "ok" : await r.text(), { status: r.ok ? 200 : 502 });
});
