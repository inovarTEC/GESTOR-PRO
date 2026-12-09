export async function sendConfirmation(email, t) {
  const link = `${process.env.APP_URL}/confirmar?token=${t}`;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      sender: { email: process.env.EMAIL_FROM, name: 'AutoGestor Pro' },
      to: [{ email }],
      subject: 'Confirme seu e-mail no AutoGestor Pro',
      htmlContent: `<p>Para começar seus 14 dias de teste, <a href="${link}">confirme seu e-mail</a>. O link vale por 24 horas.</p><p>Se você não pediu este cadastro, ignore a mensagem.</p>`,
    }),
  });
  if (!r.ok) throw new Error(`Brevo respondeu ${r.status}`);
}
