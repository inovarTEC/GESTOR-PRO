import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, today } from '@/server/user';
import { resumo, cardMonth, alertasPessoal, getSettings } from '@/server/queries';
import { addBill } from '@/server/pessoal';
import { addExpense, addExtra } from '@/server/plano';
import { onboarding } from '@/server/ajustes';
import Sheet from '@/components/Sheet';
import { BillFields, ExpenseFields } from '@/components/Forms';
import { brl, my, MAX_MONEY } from '@/lib/format';
const A = ({ label, title, children }) => <Sheet className="act" closeOnSubmit label={<strong>{label}</strong>} title={title}>{children}</Sheet>;
const msgs = { apagado: 'Todos os dados foram apagados.', 'nao-apagado': 'Nada foi apagado: marque a caixa e digite APAGAR para confirmar.' };

export default async function Page({ searchParams }) {
  const { m, alertas } = await searchParams;
  const u = await requireUser(), s = await getSettings(u.id);
  if (!s.onboarded) return <form action={onboarding} className="card"><div className="ct">👋 Como você vai usar o app?</div>
    <label>Atividade de trabalho (opcional)</label><input name="profession" placeholder="Ex.: Eletricista" maxLength={60} />
    <small>Aparece nos orçamentos e recibos. É gravada nas duas opções; você pode mudar em Ajustes.</small>
    <div className="g2" style={{ marginTop: 10 }}><button name="mode" value="pessoal">👤 Uso pessoal</button><button name="mode" value="trabalho">🛠️ Uso profissional (autônomo)</button></div></form>;
  const r = await resumo(u.id), card = await cardMonth(u.id), al = await alertasPessoal(u.id, s);
  const [goal] = await q('select * from goals where user_id=$1 and saved < target order by deadline limit 1', [u.id]);
  const pct = r.income ? Math.min(100, Math.round(r.used / r.income * 100)) : 0, show = alertas ? al : al.slice(0, 5);
  return <>
    {msgs[m] && <div className="al" role="status">{msgs[m]}</div>}
    <div className="card"><div className="ct">🧭 Visão geral do mês</div>
      {r.income ? <p>Neste mês você ganhou <b>{brl(r.income)}</b>, gastou <b>{brl(r.used - r.billsOpen)}</b> e sobram <b style={{ color: 'var(--ac)' }}>{brl(r.income - r.used)}</b>.</p>
        : <p>Informe sua renda para ver quanto sobra. <Link href="/pessoal/plano">Definir minha renda</Link></p>}
      <div className="bar"><i style={{ width: `${pct}%` }} /></div><small>{pct}% do que você ganhou já está comprometido (inclui o que ainda vai sair: {brl(r.billsOpen)}).</small>
      <div className="g2" style={{ marginTop: 12 }}>
        <div className="kpi"><span>💼 Renda</span><strong>{brl(r.income)}</strong><small>fixa {brl(r.plan.salary)} • extras {brl(r.extra)}</small></div>
        <div className="kpi"><span>👤 Veículos pessoais</span><strong>{brl(r.veh)}</strong></div>
        <div className="kpi"><span>🏠 Casa e contas</span><strong>{brl(r.home + r.billsPaid)}</strong><small>contas pagas {brl(r.billsPaid)}</small></div></div></div>
    {card.qty > 0 && <div className="card"><div className="ct">💳 Cartão do mês</div><p>{card.qty} parcela(s) neste mês: <b>{brl(card.now)}</b>. Ainda faltam {card.left} parcela(s) nos próximos meses.</p></div>}
    <div className="card"><div className="ct">⚡ Atalhos</div><div className="g2">
      <A label="🧾 Gasto rápido" title="🧾 Gasto rápido"><form action={addExpense}><ExpenseFields day={today()} /><button>Registrar gasto</button></form></A>
      <Link className="act" href="/pessoal/casa#listas"><strong>📋 Checklist</strong></Link>
      <A label="📌 Conta a pagar" title="📌 Conta a pagar"><form action={addBill}><BillFields /><button>Adicionar conta</button></form></A>
      <A label="💼 Ganho extra" title="💼 Ganho extra"><form action={addExtra}><input name="name" placeholder="Ex.: bico, freelance, venda..." required maxLength={80} />
        <div className="row"><input name="amount" type="number" min="0.01" max={MAX_MONEY} step="0.01" placeholder="Valor (R$)" required />
          <select name="freq" defaultValue="unico"><option value="unico">Só este mês</option><option value="semanal">Toda semana</option><option value="mensal">Todo mês</option></select></div><button>Adicionar ganho</button></form></A></div></div>
    {goal && <div className="card"><div className="ct">🎯 Meu objetivo</div><div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{goal.name}</span><span>{brl(goal.saved)} de {brl(goal.target)}</span></div>
      <div className="bar"><i style={{ width: `${Math.min(100, Math.round(goal.saved / goal.target * 100))}%` }} /></div><small>Prazo: {my(goal.deadline)}</small></div>}
    <div className="card" id="avisos"><div className="ct">🔔 Pendências</div>
      {!al.length && <div className="emp">Nenhum alerta por enquanto.</div>}
      {show.map(([i, t, h], k) => <div className="al" key={k}>{i} {t} <Link href={h}>Abrir ›</Link></div>)}
      {!alertas && al.length > 5 && <Link href="/pessoal?alertas=1#avisos">Ver mais ({al.length - 5})</Link>}</div></>;
}
