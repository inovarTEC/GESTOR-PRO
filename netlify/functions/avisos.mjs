import { q } from '../../src/server/db.js';
import { send } from '../../src/server/email.js';

// Roda uma vez por dia (horário UTC). Cada aviso é enviado uma única vez por usuário.
export const config = { schedule: '@daily' };
const D = "(now() at time zone 'America/Recife')::date";
const fmt = (c) => `to_char(${c} at time zone 'America/Recife','DD/MM/YYYY')`;
const link = () => `<p><a href="${process.env.APP_URL}/planos">Ver planos</a></p>`;

async function notify(kind, rows, subject, body) {
  for (const r of rows) {
    const mark = await q('insert into notices (user_id,kind,ref) values ($1,$2,$3) on conflict do nothing returning 1', [r.id, kind, r.ref]);
    if (!mark.length) continue;
    try { await send(r.email, subject, body(r) + link()); }
    catch (e) { console.error(e); await q('delete from notices where user_id=$1 and kind=$2 and ref=$3', [r.id, kind, r.ref]); }
  }
}
const trial = (days) => q(`select u.id,u.email,${fmt('u.trial_ends_at')} as ref from users u where u.confirmed_at is not null
  and (u.trial_ends_at at time zone 'America/Recife')::date = ${D} + $1::int
  and not exists (select 1 from subscriptions s where s.user_id=u.id and s.paid_until > now()) limit 200`, [days]);
const subs = (cond) => q(`select u.id,u.email,${fmt('s.paid_until')} as ref from subscriptions s join users u on u.id=s.user_id where ${cond} limit 200`);

export default async () => {
  await notify('trial3', await trial(3), 'Seu teste do AutoGestor Pro termina em 3 dias', (r) => `<p>Seu teste com tudo liberado termina em ${r.ref}. Depois disso você continua com o plano grátis e seus dados ficam salvos.</p>`);
  await notify('trial0', await trial(0), 'Hoje é o último dia do seu teste', (r) => `<p>Seu teste termina hoje (${r.ref}). Seus dados continuam salvos, com os limites do plano grátis.</p>`);
  await notify('sub_end', await subs("s.status not in ('authorized') and s.paid_until > now() and s.paid_until < now() + interval '3 days'"), 'Seu plano do AutoGestor Pro termina em breve',
    (r) => `<p>Seu plano cancelado ou pausado vale até ${r.ref}. Para continuar com todos os recursos, assine novamente.</p>`);
  await notify('sub_late', await subs("s.status in ('authorized','paused') and s.paid_until < now() and s.paid_until > now() - interval '8 days'"), 'Não conseguimos confirmar o pagamento do seu plano',
    (r) => `<p>A cobrança prevista para ${r.ref} não foi confirmada. Verifique o cartão no Mercado Pago. Você ainda tem alguns dias com o plano liberado.</p>`);
  return new Response('ok');
};
