import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { resumo } from '@/server/queries';
import { addBill } from '@/server/pessoal';
import { addExpense, addExtra } from '@/server/plano';
import Sheet from '@/components/Sheet';
import { brl } from '@/lib/format';
const A = ({ label, title, primary, children }) => <Sheet className="act" closeOnSubmit label={<strong style={{ color: primary ? 'var(--pt)' : 'var(--tx)' }}>{label}</strong>} title={title}>{children}</Sheet>;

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
    <div className="card"><div className="ct">⚡ Atalhos</div><div className="g2">
      <Sheet className="act" closeOnSubmit title="🧾 Gasto rápido" label={<strong style={{ color: 'var(--pt)' }}>🧾 Gasto rápido</strong>}>
        <form action={addExpense}><input type="hidden" name="vehicle" value="0" /><input name="description" placeholder="Ex.: lanche, padaria, uber..." required maxLength={80} />
          <div className="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required /><input name="date" type="date" required /></div><button>Registrar gasto</button></form></Sheet>
      <Link className="act" href="/pessoal/casa#listas"><strong>📋 Checklist</strong></Link>
      <A label="📌 Conta a pagar" title="📌 Conta a pagar"><form action={addBill}><input name="name" placeholder="Ex.: energia, água, internet" required maxLength={80} />
        <div className="row"><input name="day" type="number" min="1" max="31" placeholder="Dia" required /><input name="amount" type="number" min="0" step="0.01" placeholder="Valor (R$)" required /></div><button>Adicionar conta</button></form></A>
      <A label="💼 Ganho extra" title="💼 Ganho extra"><form action={addExtra}><input name="name" placeholder="Ex.: bico, freelance, venda..." required maxLength={80} />
        <div className="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required />
          <select name="freq"><option value="unico">Só este mês</option><option value="semanal">Toda semana</option><option value="mensal">Todo mês</option></select></div><button>Adicionar ganho</button></form></A></div></div>
    <div className="card" id="avisos"><div className="ct">🔔 Pendências</div>
      {open.length ? open.map((b) => <div className="al" key={b.name + b.due_day}>{b.name}: vence dia {b.due_day}</div>) : <div className="emp">Nenhum alerta por enquanto.</div>}</div></>;
}
