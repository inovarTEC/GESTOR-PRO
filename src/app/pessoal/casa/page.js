import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { addBill, toggleBill, addList, addItem, toggleItem } from '@/server/pessoal';
import { addExpense } from '@/server/plano';
import { finishPurchase, consume } from '@/server/casa';
import Sheet from '@/components/Sheet';
import Del from '@/components/Del';
import { brl } from '@/lib/format';
const abas = { dia: '🛒 Dia a dia', contas: '💳 Contas', despensa: '🥫 Despensa' };
const listas = { compra: '🛒 Lista de compras', servico: '🧹 Serviço doméstico' };
const Opts = ({ items }) => items.map((o) => <option key={o}>{o}</option>);

export default async function Page({ searchParams }) {
  const { aba: a, lista: l } = await searchParams, aba = abas[a] ? a : 'dia', u = await requireUser(), m = month();
  return <>
    <div className="seg">{Object.entries(abas).map(([k, n]) => <Link key={k} href={`/pessoal/casa?aba=${k}`} className={k === aba ? 'on' : ''}>{n}</Link>)}</div>
    {aba === 'dia' && await Dia(u.id, m, listas[l] ? l : 'compra')}{aba === 'contas' && await Contas(u.id, m)}{aba === 'despensa' && await Despensa(u.id)}</>;
}
async function Dia(uid, m, tipo) {
  const rows = await q("select id,description,amount,category,payment,to_char(spent_on,'DD/MM') as day from expenses where user_id=$1 and vehicle_id is null and to_char(spent_on,'YYYY-MM')=$2 order by spent_on desc,id desc", [uid, m]);
  const lists = await q('select * from lists where user_id=$1 order by id', [uid]);
  const items = await q('select i.* from list_items i join lists l on l.id=i.list_id where l.user_id=$1 order by i.id', [uid]);
  const buys = await q("select id,name,total,to_char(bought_on,'DD/MM') as day from purchases where user_id=$1 order by bought_on desc,id desc limit 20", [uid]);
  const exp = rows.reduce((s, r) => s + Number(r.amount), 0), buy = buys.filter((b) => b.day.slice(3) === m.slice(5)).reduce((s, b) => s + Number(b.total), 0);
  const count = (k) => lists.filter((x) => x.kind === k).length;
  return <><div className="card big"><small>Gasto da casa neste mês</small><h2>{brl(exp + buy)}</h2>
      <div className="g2"><div className="kpi"><span>🛒 Compras marcadas</span><strong>{brl(buy)}</strong></div><div className="kpi"><span>🍔 Gastos do dia a dia</span><strong>{brl(exp)}</strong></div></div></div>
    <form action={addExpense} className="card"><div className="ct">➕ Gasto do dia a dia</div><input type="hidden" name="vehicle" value="0" />
      <input name="description" placeholder="Ex.: lanche, padaria, uber..." required maxLength={80} />
      <div className="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required /><select name="category"><Opts items={['Mercado', 'Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Outros']} /></select></div>
      <select name="payment"><Opts items={['À vista', 'Cartão de crédito', 'Débito', 'Pix']} /></select><button>Registrar gasto</button></form>
    <div className="card">{!rows.length && <div className="emp">Nenhum gasto ainda. Anote o primeiro acima.</div>}
      {rows.map((r) => <div className="it" key={r.id}><div className="b"><div className="t"><span>{r.description}</span><span>{brl(r.amount)}</span></div><small>{r.day} • {r.category || 'Sem categoria'} • {r.payment}</small><Del type="expense" id={r.id} /></div></div>)}</div>
    <div className="card" id="listas"><div className="ct">📋 Minhas listas</div>
      <div className="seg">{Object.entries(listas).map(([k, n]) => <Link key={k} href={`/pessoal/casa?lista=${k}#listas`} className={k === tipo ? 'on' : ''}>{n} ({count(k)})</Link>)}</div>
      <form action={addList}><input type="hidden" name="kind" value={tipo} /><input name="name" placeholder="Nome da lista (ex.: Mercado, Farmácia)" required maxLength={80} /><button className="s">+ Criar lista</button></form>
      {!count(tipo) && <div className="emp">Nenhuma lista {tipo === 'compra' ? 'de compras' : 'de serviço'} ainda. Crie a primeira acima.</div>}
      {lists.filter((x) => x.kind === tipo).map((x) => <div className="it" key={x.id} style={{ display: 'block' }}><div className="ct">{x.name}</div>
        {items.filter((i) => i.list_id === x.id).map((i) => <div key={i.id} style={{ display: 'flex', gap: 6 }}><form action={toggleItem} style={{ flex: 1 }}><input type="hidden" name="id" value={i.id} /><button className="s" aria-pressed={i.done}>{i.done ? '✅' : '⬜'} {i.text}</button></form><Del type="item" id={i.id} /></div>)}
        <form action={addItem}><input type="hidden" name="id" value={x.id} /><div className="row"><input name="text" placeholder="Novo item" required maxLength={80} /><button className="s">Adicionar</button></div></form>
        {tipo === 'compra' && <Sheet className="act" closeOnSubmit title="Finalizar compra" label={<strong>✔️ Finalizar compra</strong>}>
          <form action={finishPurchase}><input type="hidden" name="id" value={x.id} /><small>Os itens marcados vão para a Despensa e saem da lista.</small>
            <label>Total pago (R$)</label><input name="total" type="number" min="0" step="0.01" required /><button>Finalizar</button></form></Sheet>}
        <Del type="list" id={x.id} /></div>)}</div>
    <div className="card"><div className="ct">🧾 Compras finalizadas</div>
      {!buys.length && <div className="emp">Nenhuma compra finalizada ainda. Na sua lista de compras, toque em &quot;Finalizar compra&quot; e informe o total pago.</div>}
      {buys.map((b) => <div className="it" key={b.id}><div className="b"><div className="t"><span>{b.name}</span><span>{brl(b.total)}</span></div><small>{b.day}</small><Del type="purchase" id={b.id} /></div></div>)}</div></>;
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
async function Despensa(uid) {
  const rows = await q('select p.id,p.name,p.consumed,pu.name as buy from pantry p left join purchases pu on pu.id=p.purchase_id where p.user_id=$1 order by p.consumed,p.id desc limit 300', [uid]);
  const home = rows.filter((r) => !r.consumed);
  return <><div className="card big"><small>Itens em casa</small><h2>{home.length}</h2><small>{rows.length - home.length} já consumidos</small></div>
    <div className="card"><div className="ct">🥫 Despensa</div>{!rows.length && <div className="emp">Vazia. Finalize uma compra para os itens marcados virem para cá.</div>}
      {rows.map((r) => <div className="it" key={r.id}><div className="b"><div className="t"><span style={{ textDecoration: r.consumed ? 'line-through' : 'none' }}>{r.name}</span></div><small>{r.buy ?? 'Compra apagada'}</small>
        <form action={consume}><input type="hidden" name="id" value={r.id} /><button className="s">{r.consumed ? 'Voltar para a despensa' : '✔️ Acabou'}</button></form><Del type="pantry" id={r.id} /></div></div>)}</div></>;
}
