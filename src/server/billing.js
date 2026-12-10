'use server';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { requireUser } from './user';
import { q } from './db';
import { PLANS, MONTHS } from './planos';

export async function subscribe(form) {
  const u = await requireUser();
  const plan = String(form.get('plan')), cycle = String(form.get('cycle'));
  if (!PLANS[plan] || !MONTHS[cycle]) redirect('/planos');
  // Credenciais só no servidor (variáveis de ambiente da Netlify).
  if (!process.env.MP_ACCESS_TOKEN || !process.env.APP_URL) redirect(`/planos?m=erro&d=${encodeURIComponent('Pagamento ainda não configurado.')}`);
  // O Mercado Pago exige o e-mail da conta de quem vai pagar (pode ser diferente do e-mail de login).
  const payer = String(form.get('payer_email') || u.email).trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payer)) redirect('/planos?m=email');
  const r = await fetch('https://api.mercadopago.com/preapproval', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, 'content-type': 'application/json', 'x-idempotency-key': randomUUID() },
    body: JSON.stringify({
      reason: `AutoGestor Pro ${PLANS[plan].nome} (${cycle})`,
      payer_email: payer,
      external_reference: `${u.id}|${plan}|${cycle}`,
      auto_recurring: { frequency: MONTHS[cycle], frequency_type: 'months', transaction_amount: PLANS[plan].preco[cycle], currency_id: 'BRL' },
      back_url: `${process.env.APP_URL}/planos?m=retorno`,
      notification_url: `${process.env.APP_URL}/api/webhooks/mercadopago`,
      status: 'pending',
    }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || !body.init_point) {
    console.error('Mercado Pago', r.status, body);
    redirect(`/planos?m=erro&d=${encodeURIComponent(`${r.status}: ${body.message || body.error || 'sem detalhe'}`.slice(0, 160))}`);
  }
  redirect(body.init_point);
}

export async function cancelSubscription() {
  const u = await requireUser();
  const [s] = await q('select mp_id from subscriptions where user_id=$1', [u.id]);
  if (!s) redirect('/planos');
  if (!process.env.MP_ACCESS_TOKEN) redirect('/planos?m=erro-cancelar');
  const r = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(s.mp_id)}`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'cancelled' }),
  });
  if (!r.ok) { console.error('Mercado Pago cancelar', r.status); redirect('/planos?m=erro-cancelar'); }
  await q("update subscriptions set status='cancelled', updated_at=now() where user_id=$1", [u.id]);
  redirect('/planos?m=cancelado');
}
