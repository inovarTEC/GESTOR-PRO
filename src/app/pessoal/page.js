import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { resumo } from '@/server/queries';
import { brl } from '@/lib/format';
const atalhos = [['🧾', 'Gasto rápido', '/pessoal/casa'], ['📋', 'Checklist', '/pessoal/casa?aba=listas'],
  ['📌', 'Conta a pagar', '/pessoal/casa?aba=contas'], ['💼', 'Ganho extra', '/pessoal/plano']];

export default async function Page() {
  const u = await requireUser(), r = await resumo(u.id);
  const open = await q('select name,due_day from bills where user_id=$1 and paid_month is distinct from $2 order by due_day', [u.id, month()]);
  const pct = r.income ? Math.min(100, Math.round(r.used / r.income * 100)) : 0;
  return <>
    <div className="card"><div className="ct">🧭 Visão geral do mês</div>
      <p>Neste mês você ganhou <b>{brl(r.income)}</b>, gastou <b>{brl(r.used)}</b> e sobram <b style={{ color: 'var(--ac)' }}>{brl(r.income - r.used)}</b>.</p>
      <div className="bar"><i style={{ width: `${pct}%` }} /></div><small>{pct}% do que você ganhou já está comprometido.</small>
      <div className="g2" style={{ marginTop: 12 }}>
        <div className="kpi"><span>💼 Renda</span><strong>{brl(r.income)}</strong><small>fixa {brl(r.plan.salary)} • extras {brl(r.extra)}</small></div>
        <div className="kpi"><span>👤 Veículos pessoais</span><strong>{brl(r.veh)}</strong></div>
        <div className="kpi"><span>🏠 Casa e contas</span><strong>{brl(r.home + r.bills)}</strong></div></div></div>
    <div className="card"><div className="ct">⚡ Atalhos</div>
      <div className="g2">{atalhos.map(([i, t, h]) => <Link key={t} className="act" href={h}><strong>{i} {t}</strong></Link>)}</div></div>
    <div className="card"><div className="ct">🔔 Pendências</div>
      {open.length ? open.map((b) => <div className="al" key={b.name + b.due_day}>{b.name}: vence dia {b.due_day}</div>) : <div className="emp">Nenhum alerta por enquanto.</div>}</div></>;
}
