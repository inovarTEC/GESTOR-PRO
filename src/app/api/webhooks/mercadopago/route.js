import { createHmac, timingSafeEqual } from 'node:crypto';
import { q } from '@/server/db';
import { PLANS, MONTHS } from '@/server/planos';

export const dynamic = 'force-dynamic';

function valid(req, dataId) {
  const parts = Object.fromEntries((req.headers.get('x-signature') ?? '').split(',').map((p) => p.trim().split('=')));
  if (!parts.ts || !/^[a-f0-9]{64}$/i.test(parts.v1 ?? '') || !process.env.MP_WEBHOOK_SECRET || !process.env.MP_ACCESS_TOKEN) return false;
  if (dataId && !/^[\w-]{1,64}$/.test(dataId)) return false;
  const manifest = `${dataId ? `id:${dataId.toLowerCase()};` : ''}request-id:${req.headers.get('x-request-id') ?? ''};ts:${parts.ts};`;
  const mine = Buffer.from(createHmac('sha256', process.env.MP_WEBHOOK_SECRET).update(manifest).digest('hex'));
  const theirs = Buffer.from(parts.v1);
  return mine.length === theirs.length && timingSafeEqual(mine, theirs);
}

export async function POST(req) {
  const dataId = new URL(req.url).searchParams.get('data.id');
  if (!valid(req, dataId)) return new Response('assinatura inválida', { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (body.type !== 'subscription_preapproval' || !dataId) return new Response('ok'); // outros eventos: ignorados

  // Não confiamos no corpo da notificação: o estado real vem direto da API do Mercado Pago.
  const r = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(dataId)}`, { headers: { authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` } });
  if (!r.ok) return new Response('erro ao consultar', { status: 500 }); // o Mercado Pago tenta de novo
  const s = await r.json();
  const [uid, plan, cycle] = String(s.external_reference ?? '').split('|');
  if (!/^\d+$/.test(uid) || !PLANS[plan] || !MONTHS[cycle]) return new Response('ok');
  const next = s.status === 'authorized' && s.next_payment_date ? new Date(s.next_payment_date) : null;
  await q(`insert into subscriptions (user_id,plan,cycle,mp_id,status,paid_until) select id,$2::text,$3::text,$4::text,$5::text,$6::timestamptz from users where id=$1::bigint
    on conflict (user_id) do update set plan=$2, cycle=$3, mp_id=$4, status=$5, updated_at=now(),
      paid_until = case when $6::timestamptz is null then subscriptions.paid_until when subscriptions.mp_id=$4 then greatest($6::timestamptz, subscriptions.paid_until) else $6::timestamptz end`,
    [uid, plan, cycle, String(s.id), String(s.status), next && !Number.isNaN(+next) ? next.toISOString() : null]);
  return new Response('ok');
}
