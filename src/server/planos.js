import { redirect } from 'next/navigation';
import { q } from './db';
import { requireUser } from './user';

export const PLANS = {
  pessoal: { nome: 'Pessoal', preco: { mensal: 9.9, semestral: 49.9, anual: 89.9 } },
  profissional: { nome: 'Profissional', preco: { mensal: 19.9, semestral: 99.9, anual: 179.9 } },
  completo: { nome: 'Completo', preco: { mensal: 24.9, semestral: 129.9, anual: 229.9 } },
};
export const MONTHS = { mensal: 1, semestral: 6, anual: 12 };
const GRACE = '7 days';

// Limites do plano grátis (número de itens já cadastrados).
const LIMITS = {
  bills: { area: 'pessoal', max: 5, sql: 'select count(*) n from bills where user_id=$1' },
  vehicles: { area: 'pessoal', max: 1, sql: "select count(*) n from vehicles where user_id=$1 and usage='pessoal'" },
  workVehicles: { area: 'trabalho', max: 1, sql: "select count(*) n from vehicles where user_id=$1 and usage='trabalho'" },
  checklists: { area: 'trabalho', max: 2, sql: 'select count(*) n from checklists where user_id=$1' },
  products: { area: 'pessoal', max: 10, sql: 'select count(*) n from pantry_products where user_id=$1' },
  lists: { area: 'pessoal', max: 2, sql: 'select count(*) n from lists where user_id=$1' },
  goals: { area: 'pessoal', max: 1, sql: 'select count(*) n from goals where user_id=$1' },
  clients: { area: 'trabalho', max: 5, sql: 'select count(*) n from clients where user_id=$1' },
  appointments: { area: 'trabalho', max: 10, sql: "select count(*) n from appointments where user_id=$1 and deleted_at is null and to_char(starts_at,'YYYY-MM')=to_char(now() at time zone 'America/Recife','YYYY-MM')" },
};

export async function access(u) {
  const [r] = await q(`select ($2::timestamptz > now()) as trial, s.plan, (s.paid_until is not null and s.paid_until + (case when s.status = 'authorized' then $3::interval else interval '0' end) > now()) as paid from (select 1) x left join subscriptions s on s.user_id=$1`, [u.id, u.trial_ends_at, GRACE]);
  const has = (p) => r.paid && (r.plan === p || r.plan === 'completo');
  return { trial: r.trial, plan: r.paid ? r.plan : null, pessoal: r.trial || has('pessoal'), trabalho: r.trial || has('profissional') };
}

// Chamada no início das ações que criam itens: acima do limite, manda para a página de planos.
export async function guard(resource) {
  const u = await requireUser(), l = LIMITS[resource];
  if ((await access(u))[l.area]) return;
  const [{ n }] = await q(l.sql, [u.id]);
  if (Number(n) >= l.max) redirect(`/planos?limite=${resource}`);
}
