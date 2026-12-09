'use server';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { requireUser } from './user';
import { PLANS, MONTHS } from './planos';

export async function subscribe(form) {
  const u = await requireUser();
  const plan = String(form.get('plan')), cycle = String(form.get('cycle'));
  if (!PLANS[plan] || !MONTHS[cycle]) redirect('/planos');
  const r = await fetch('https://api.mercadopago.com/preapproval', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, 'content-type': 'application/json', 'x-idempotency-key': randomUUID() },
    body: JSON.stringify({
      reason: `AutoGestor Pro ${PLANS[plan].nome} (${cycle})`,
      external_reference: `${u.id}|${plan}|${cycle}`,
      auto_recurring: { frequency: MONTHS[cycle], frequency_type: 'months', transaction_amount: PLANS[plan].preco[cycle], currency_id: 'BRL' },
      back_url: `${process.env.APP_URL}/planos?m=retorno`,
      notification_url: `${process.env.APP_URL}/api/webhooks/mercadopago`,
      status: 'pending',
    }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || !body.init_point) { console.error('Mercado Pago', r.status, body); redirect('/planos?m=erro'); }
  redirect(body.init_point);
}
