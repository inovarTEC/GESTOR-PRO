import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { addBill, toggleBill, addList, addItem, toggleItem } from '@/server/pessoal';
import { addExpense } from '@/server/plano';
import Del from '@/components/Del';
import { brl } from '@/lib/format';
const abas = { dia: '🛒 Dia a dia', contas: '💳 Contas', listas: '📋 Listas' };

export default async function Page({ searchParams }) {
  const { aba: a } = await searchParams, aba = abas[a] ? a : 'dia', u = await requireUser(), m = month();
  return <>
    <div className="seg">{Object.entries(abas).map(([k, n]) => <Link key={k} href={`/pessoal/casa?aba=${k}`} className={k === aba ? 'on' : ''}>{n}</Link>)}</div>
    {aba === 'dia' && await Dia(u.id, m)}{aba === 'contas' && await Contas(u.id, m)}{aba === 'listas' && await Listas(u.id)}</>;
}
async function Dia(uid, m) {
  const rows = await q("select id,description,amount,to_char(spent_on,'DD/MM') as day from expenses where user_id=$1 and vehicle_id is null and to_char(spent_on,'YYYY-MM')=$2 order by spent_on desc,id desc", [uid, m]);
  return <><div className="card big"><small>Gasto da casa neste mês</small><h2>{brl(rows.reduce((s, r) => s + Number(r.amount), 0))}</h2></div>
    <form action={addExpense} className="card"><div className="ct">➕ Gasto do dia a dia</div><input type="hidden" name="vehicle" value="0" />
      <input name="description" placeholder="Ex.: lanche, padaria, uber..." required maxLength={80} />
      <div className="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required /><input name="date" type="date" required /></div>
      <button>Registrar gasto</button></form>
    <div className="card">{!rows.length && <div className="emp">Nenhum gasto ainda. Anote o primeiro acima.</div>}
      {rows.map((r) => <div className="it" key={r.id}><div className="b"><div className="t"><span>{r.description}</span><span>{brl(r.amount)}</span></div><small>{r.day}</small><Del type="expense" id={r.id} /></div></div>)}</div></>;
}
async function Contas(uid, m) {
  const bills = await q('select * from bills where user_id=$1 order by due_day,id', [uid]);
  return <><div className="card">{!bills.length && <div className="emp">Cadastre sua primeira conta abaixo.</div>}
    {bills.map((b) => <div className="it" key={b.id}><div className="b"><div className="t"><span>{b.name}</span><span>{brl(b.amount)}</span></div><small>Vence dia {b.due_day}</small>
      <form action={toggleBill}><input type="hidden" name="id" value={b.id} /><button className="s">{b.paid_month === m ? '✅ Paga. Desfazer' : 'Marcar como paga'}</button></form><Del type="bill" id={b.id} /></div></div>)}</div>
    <form action={addBill} className="card"><div className="ct">📌 Nova conta</div><input name="name" placeholder="Ex.: energia, água, internet" required maxLength={80} />
      <div className="row"><input name="day" type="number" min="1" max="31" placeholder="Dia" required /><input name="amount" type="number" min="0" step="0.01" placeholder="Valor (R$)" required /></div>
      <button>Adicionar conta</button></form></>;
}
async function Listas(uid) {
  const lists = await q('select * from lists where user_id=$1 order by id', [uid]);
  const items = await q('select i.* from list_items i join lists l on l.id=i.list_id where l.user_id=$1 order by i.id', [uid]);
  return <>{lists.map((l) => <div className="card" key={l.id}><div className="ct">{l.kind === 'compra' ? '🛒' : '🧹'} {l.name}</div>
    {items.filter((i) => i.list_id === l.id).map((i) => <div className="it" key={i.id}><div className="b">
      <form action={toggleItem}><input type="hidden" name="id" value={i.id} /><button className="s" aria-pressed={i.done}>{i.done ? '✅' : '⬜'} {i.text}</button></form><Del type="item" id={i.id} /></div></div>)}
    <form action={addItem}><input type="hidden" name="id" value={l.id} /><div className="row"><input name="text" placeholder="Novo item" required maxLength={80} /><button className="s">Adicionar</button></div></form>
    <Del type="list" id={l.id} /></div>)}
    <form action={addList} className="card"><div className="ct">Nova lista</div><input name="name" placeholder="Ex.: Mercado, Farmácia" required maxLength={80} />
      <select name="kind"><option value="compra">🛒 Lista de compras</option><option value="servico">🧹 Serviço doméstico</option></select><button>+ Criar lista</button></form></>;
}
