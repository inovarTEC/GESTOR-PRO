import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, month, today } from '@/server/user';
import { addBill, editBill, setBillMonth, toggleBill, addList, addItem, editItem, toggleItem } from '@/server/pessoal';
import { addExpense } from '@/server/plano';
import { finishPurchase, consume, saveProduct, stepProduct, generateList } from '@/server/casa';
import { toggleParcel } from '@/server/veiculos';
import { billsOf, vehicleParcels } from '@/server/queries';
import Sheet from '@/components/Sheet';
import Del from '@/components/Del';
import { BillFields, ExpenseFields, BILL_KINDS, Money, Opts } from '@/components/Forms';
import { brl, dmy, monthName, addMonths } from '@/lib/format';
const abas = { dia: '🛒 Dia a dia', contas: '💳 Contas', despensa: '🥫 Despensa' };
const listas = { compra: '🛒 Lista de compras', servico: '🧹 Serviço doméstico' };
const UNITS = ['un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz'];
const kindName = Object.fromEntries(BILL_KINDS);

export default async function Page({ searchParams }) {
  const sp = await searchParams, aba = abas[sp.aba] ? sp.aba : 'dia', u = await requireUser();
  const m = /^\d{4}-\d{2}$/.test(sp.m ?? '') ? sp.m : month();
  return <>
    <div className="seg">{Object.entries(abas).map(([k, n]) => <Link key={k} href={`/pessoal/casa?aba=${k}`} className={k === aba ? 'on' : ''}>{n}</Link>)}</div>
    {aba === 'dia' && await Dia(u.id, month(), listas[sp.lista] ? sp.lista : 'compra')}{aba === 'contas' && await Contas(u.id, m)}{aba === 'despensa' && await Despensa(u.id, sp.m === 'nada')}</>;
}
async function Dia(uid, m, tipo) {
  const rows = await q("select id,description,amount,category,payment,to_char(spent_on,'YYYY-MM-DD') as day,parcel_total from expenses where user_id=$1 and vehicle_id is null and to_char(spent_on,'YYYY-MM')=$2 order by spent_on desc,id desc", [uid, m]);
  const lists = await q('select * from lists where user_id=$1 order by id', [uid]);
  const items = await q('select i.* from list_items i join lists l on l.id=i.list_id where l.user_id=$1 order by i.id', [uid]);
  const buys = await q("select id,name,total,store,to_char(bought_on,'YYYY-MM-DD') as day from purchases where user_id=$1 order by bought_on desc,id desc limit 20", [uid]);
  const exp = rows.reduce((s, r) => s + Number(r.amount), 0), buy = buys.filter((b) => b.day.startsWith(m)).reduce((s, b) => s + Number(b.total), 0);
  const count = (k) => lists.filter((x) => x.kind === k).length;
  return <><div className="card big"><small>Gasto da casa neste mês</small><h2>{brl(exp + buy)}</h2>
      <div className="g2"><div className="kpi"><span>🛒 Compras finalizadas</span><strong>{brl(buy)}</strong></div><div className="kpi"><span>🍔 Gastos do dia a dia</span><strong>{brl(exp)}</strong></div></div></div>
    <form action={addExpense} className="card"><div className="ct">➕ Gasto do dia a dia</div><ExpenseFields day={today()} /><button>Registrar gasto</button></form>
    <div className="card">{!rows.length && <div className="emp">Nenhum gasto ainda. Anote o primeiro acima.</div>}
      {rows.map((r) => <div className="it" key={r.id}><div className="b"><div className="t"><span>{r.description}</span><span>{brl(r.amount)}</span></div><small>{dmy(r.day)} • {r.category || 'Sem categoria'} • {r.payment}</small>
        <Del type="expense" id={r.id} warn={r.parcel_total > 1 ? 'Apaga todas as parcelas desta compra.' : undefined} /></div></div>)}</div>
    <div className="card" id="listas"><div className="ct">📋 Minhas listas</div>
      <div className="seg">{Object.entries(listas).map(([k, n]) => <Link key={k} href={`/pessoal/casa?lista=${k}#listas`} className={k === tipo ? 'on' : ''}>{n} ({count(k)})</Link>)}</div>
      <form action={addList}><input type="hidden" name="kind" value={tipo} /><input name="name" placeholder="Nome da lista (ex.: Mercado, Farmácia)" required maxLength={80} /><button className="s">+ Criar lista</button></form>
      {!count(tipo) && <div className="emp">Nenhuma lista {tipo === 'compra' ? 'de compras' : 'de serviço'} ainda. Crie a primeira acima.</div>}
      {lists.filter((x) => x.kind === tipo).map((x) => { const its = items.filter((i) => i.list_id === x.id), est = its.reduce((s, i) => s + Number(i.price || 0), 0);
        return <div className="it" key={x.id} style={{ display: 'block' }}><div className="ct">{x.name}{est > 0 && <small> • estimado {brl(est)}</small>}</div>
        {its.map((i) => <div key={i.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><form action={toggleItem} style={{ flex: 1 }}><input type="hidden" name="id" value={i.id} />
          <button className="s" aria-pressed={i.done}>{i.done ? '✅' : '⬜'} {i.text}{i.qty ? ` • ${Number(i.qty)} ${i.unit || ''}` : ''}{i.price ? ` • ${brl(i.price)}` : ''}</button></form>
          <Sheet aria="Editar item" closeOnSubmit title="✏️ Editar item" label="✏️"><form action={editItem}><input type="hidden" name="id" value={i.id} />
            <input name="text" defaultValue={i.text} required maxLength={80} /><div className="row"><input name="qty" type="number" min="0" step="0.01" placeholder="Quantidade" defaultValue={i.qty ?? ''} />
            <select name="unit" defaultValue={i.unit || 'un'}><Opts items={UNITS} /></select></div>
            <div className="row"><Money name="unit_price" placeholder="Preço unitário" required={false} min="0" /><Money name="price" placeholder="Preço total" required={false} min="0" defaultValue={i.price ?? ''} /></div><button>Salvar</button></form></Sheet>
          <Del type="item" id={i.id} label="🗑" /></div>)}
        <form action={addItem}><input type="hidden" name="id" value={x.id} /><div className="row"><input name="text" placeholder="Novo item" required maxLength={80} />{tipo === 'compra' && <Money name="price" placeholder="Preço (opcional)" required={false} min="0" />}<button className="s">Adicionar</button></div></form>
        {tipo === 'compra' && <Sheet className="act" closeOnSubmit title="Finalizar compra" label={<strong>✔️ Finalizar compra</strong>}>
          <form action={finishPurchase}><input type="hidden" name="id" value={x.id} /><small>Vale o total pago. Entram os itens marcados (sem nenhum marcado, entram todos) e vão para a Despensa.</small>
            <label>Total pago (R$)</label><Money name="total" min="0" defaultValue={est ? est.toFixed(2) : ''} />
            <div className="row"><input name="store" placeholder="Loja (opcional)" maxLength={60} /><input name="date" type="date" defaultValue={today()} max={today()} required /></div><button>Finalizar</button></form></Sheet>}
        <Del type="list" id={x.id} /></div>; })}</div>
    <div className="card"><div className="ct">🧾 Compras finalizadas</div>
      {!buys.length && <div className="emp">Nenhuma compra finalizada ainda. Na sua lista de compras, toque em &quot;Finalizar compra&quot; e informe o total pago.</div>}
      {buys.map((b) => <div className="it" key={b.id}><div className="b"><div className="t"><span>{b.name}</span><span>{brl(b.total)}</span></div><small>{dmy(b.day)}{b.store ? ` • ${b.store}` : ''}</small><Del type="purchase" id={b.id} /></div></div>)}</div></>;
}
async function Contas(uid, m) {
  const bills = await billsOf(uid, m), parcels = await vehicleParcels(uid, m);
  const total = bills.reduce((s, b) => s + Number(b.amount), 0) + parcels.reduce((s, p) => s + p.amount, 0);
  const paid = bills.filter((b) => b.paid_on).reduce((s, b) => s + Number(b.amount), 0) + parcels.filter((p) => p.paid).reduce((s, p) => s + p.amount, 0);
  const nav = (d) => `/pessoal/casa?aba=contas&m=${addMonths(m, d)}`;
  return <><div className="card big"><div className="t" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <Link className="ib" href={nav(-1)} aria-label="Mês anterior">‹</Link><strong>{monthName(m)}</strong><Link className="ib" href={nav(1)} aria-label="Próximo mês">›</Link></div>
    <div className="g2"><div className="kpi"><span>Total do mês</span><strong>{brl(total)}</strong></div><div className="kpi"><span>Falta pagar</span><strong>{brl(total - paid)}</strong></div></div></div>
    <div className="card">{!bills.length && !parcels.length && <div className="emp">Cadastre sua primeira conta abaixo.</div>}
      {bills.map((b) => <div className="it" key={b.id}><div className="b"><div className="t"><span>{kindName[b.kind]?.split(' ')[0]} {b.name}</span><span>{brl(b.amount)}</span></div>
        <small>Vence {dmy(b.due)}{b.custom ? ' • valor deste mês' : ''}{b.paid_on ? ` • paga em ${dmy(b.paid_on)}` : ''}</small>
        <form action={toggleBill}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="month" value={m} /><button className="s">{b.paid_on ? '✅ Paga. Desfazer' : 'Marcar como paga'}</button></form>
        <Sheet className="s" closeOnSubmit title="Valor deste mês" label="💲 Valor deste mês"><form action={setBillMonth}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="month" value={m} />
          <small>Muda só {monthName(m)}. O valor padrão continua {brl(b.base)}.</small><Money min="0" defaultValue={b.amount} /><button>Salvar</button></form></Sheet>
        <Sheet className="s" closeOnSubmit title="✏️ Editar conta" label="✏️ Editar"><form action={editBill}><input type="hidden" name="id" value={b.id} /><BillFields b={b} /><button>Salvar</button></form></Sheet>
        <Del type="bill" id={b.id} /></div></div>)}
      {parcels.map((p) => <div className="it" key={`${p.type}${p.vid}${p.n}`}><div className="b"><div className="t"><span>🚘 {p.name}</span><span>{brl(p.amount)}</span></div><small>Vence {dmy(p.due)}</small>
        <form action={toggleParcel}><input type="hidden" name="type" value={p.type} /><input type="hidden" name="vehicle" value={p.vid} /><input type="hidden" name="n" value={p.n} />
          <button className="s">{p.paid ? '✅ Paga. Desfazer' : 'Marcar como paga'}</button></form></div></div>)}</div>
    <form action={addBill} className="card"><div className="ct">📌 Nova conta</div><BillFields /><button>Adicionar conta</button></form></>;
}
async function Despensa(uid, nada) {
  const prods = await q("select *, (current_date - price_on) as age from pantry_products where user_id=$1 order by name", [uid]);
  const rows = await q('select p.id,p.name,p.consumed,pu.name as buy from pantry p left join purchases pu on pu.id=p.purchase_id where p.user_id=$1 order by p.consumed,p.id desc limit 300', [uid]);
  const low = prods.filter((p) => Number(p.qty) < Number(p.ideal));
  const est = low.reduce((s, p) => s + Number(p.price || 0) * (Number(p.ideal) - Number(p.qty)), 0);
  const Form = ({ p = {} }) => <><input name="name" placeholder="Produto (ex.: arroz)" required maxLength={60} defaultValue={p.name} />
    <div className="row"><select name="unit" defaultValue={p.unit || 'un'}><Opts items={UNITS} /></select><input name="ideal" type="number" min="0" step="0.01" placeholder="Estoque ideal" required defaultValue={p.ideal ?? ''} /></div>
    <div className="row"><input name="qty" type="number" min="0" step="0.01" placeholder="Tenho agora" required defaultValue={p.qty ?? '0'} /><Money name="price" placeholder="Preço unitário" min="0" required={false} defaultValue={p.price ?? ''} /></div></>;
  return <><div className="card big"><small>Abaixo do ideal</small><h2>{low.length} de {prods.length}</h2><small>Compra estimada para repor: {brl(est)}</small>
      {nada && <div className="al">✅ Nada abaixo do ideal. Nenhuma lista criada.</div>}
      <form action={generateList}><button className="s">🛒 Gerar lista do que falta</button></form></div>
    <div className="card"><div className="ct">🥫 Meus produtos</div>{!prods.length && <div className="emp">Cadastre os produtos que você sempre tem em casa e o estoque ideal.</div>}
      {prods.map((p) => { const pct = Number(p.ideal) ? Math.min(100, Math.round(Number(p.qty) / Number(p.ideal) * 100)) : 100;
        return <div className="it" key={p.id}><div className="b"><div className="t"><span>{p.name}</span><span>{Number(p.qty)} / {Number(p.ideal)} {p.unit}</span></div>
          <div className="bar"><i style={{ width: `${pct}%`, background: pct < 34 ? '#dc2626' : pct < 100 ? '#f59e0b' : '#16a34a' }} /></div>
          <small>{Number(p.price) ? `${brl(p.price)}/${p.unit}` : 'Sem preço'}{p.age > 45 ? ' • ⚠️ preço com mais de 45 dias, confira' : ''}</small>
          <div style={{ display: 'flex', gap: 6 }}>{['menos', 'mais'].map((d) => <form key={d} action={stepProduct}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="dir" value={d} /><button className="s" aria-label={d}>{d === 'menos' ? '−' : '＋'}</button></form>)}
            <Sheet className="s" closeOnSubmit title="✏️ Editar produto" label="✏️"><form action={saveProduct}><input type="hidden" name="id" value={p.id} /><Form p={p} /><button>Salvar</button></form></Sheet></div>
          <Del type="product" id={p.id} /></div></div>; })}
      <Sheet className="act" closeOnSubmit title="🥫 Novo produto" label={<strong>+ Novo produto</strong>}><form action={saveProduct}><Form /><button>Adicionar</button></form></Sheet></div>
    {rows.length > 0 && <div className="card"><div className="ct">🧺 Itens de compras</div>
      {rows.map((r) => <div className="it" key={r.id}><div className="b"><div className="t"><span style={{ textDecoration: r.consumed ? 'line-through' : 'none' }}>{r.name}</span></div><small>{r.buy ?? 'Compra apagada'}</small>
        <form action={consume}><input type="hidden" name="id" value={r.id} /><button className="s">{r.consumed ? 'Voltar para a despensa' : '✔️ Acabou'}</button></form><Del type="pantry" id={r.id} /></div></div>)}</div>}</>;
}
