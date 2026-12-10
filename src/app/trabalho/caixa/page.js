import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, month, today } from '@/server/user';
import { addEntry } from '@/server/trabalho';
import { resultado, TCAT, MATERIAL } from '@/server/trabalhoQ';
import Del from '@/components/Del';
import TrabalhoTabs from '@/components/TrabalhoTabs';
import { Money, Opts } from '@/components/Forms';
import { brl, dmy, monthName, addMonths } from '@/lib/format';

export default async function Page({ searchParams }) {
  const sp = await searchParams, u = await requireUser(), ano = sp.v === 'ano';
  const per = ano ? (/^\d{4}$/.test(sp.p ?? '') ? sp.p : month().slice(0, 4)) : (/^\d{4}-\d{2}$/.test(sp.p ?? '') ? sp.p : month());
  const fmt = ano ? 'YYYY' : 'YYYY-MM', r = await resultado(u.id, per);
  const rows = await q(`select id,type,description,amount,category,client,parcel_total,to_char(day,'YYYY-MM-DD') as d from work_entries where user_id=$1 and to_char(day,$2)=$3 order by day desc,id desc limit 500`, [u.id, fmt, per]);
  const cats = await q(`select category, sum(amount) v from work_entries where user_id=$1 and type='gasto' and to_char(day,$2)=$3 group by 1 order by 2 desc`, [u.id, fmt, per]);
  const [{ par }] = await q(`select coalesce(sum(amount),0) par from work_entries where user_id=$1 and type='gasto' and parcel_total>1 and to_char(day,$2)=$3`, [u.id, fmt, per]);
  const [{ mat }] = await q(`select coalesce(sum(${MATERIAL}),0) mat from appointments a where a.user_id=$1 and a.deleted_at is null and a.status='atendido' and to_char(a.starts_at,$2)=$3`, [u.id, fmt, per]);
  const all = [...cats.map((c) => [c.category, Number(c.v)]), ['Materiais dos atendimentos', Number(mat)], ['Veículos de trabalho', r.veh]].filter((c) => c[1] > 0);
  const max = Math.max(1, ...all.map((c) => c[1]));
  const prev = ano ? String(+per - 1) : addMonths(per, -1), next = ano ? String(+per + 1) : addMonths(per, 1);
  const link = (p, v = ano ? 'ano' : 'mes') => `/trabalho/caixa?v=${v}&p=${p}`;
  return <><TrabalhoTabs atual="/trabalho/caixa" />
    <div className="seg"><Link href={link(month(), 'mes')} className={ano ? '' : 'on'}>Mês</Link><Link href={link(month().slice(0, 4), 'ano')} className={ano ? 'on' : ''}>Ano</Link></div>
    <div className="card"><div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}><Link className="ib" href={link(prev)}>‹</Link><strong>{ano ? per : monthName(per)}</strong><Link className="ib" href={link(next)}>›</Link></div>
      <div className="g2"><div className="kpi"><span>💰 Ganhos</span><strong>{brl(r.gain)}</strong></div><div className="kpi"><span>🧾 Gastos</span><strong>{brl(r.cost)}</strong></div>
        <div className="kpi"><span>✅ Lucro</span><strong>{brl(r.profit)}</strong></div><div className="kpi"><span>📈 Margem</span><strong>{r.margin === null ? '—' : `${r.margin}%`}</strong></div></div>
      <small>Ganhos: atendimentos pagos {brl(r.paid)} + lançados {brl(r.extra)}. Gastos: lançados {brl(r.entries)} + materiais {brl(r.mat)} + veículos de trabalho {brl(r.veh)}.</small>
      {r.receber > 0 && <div className="al">⏳ A receber (todos os períodos): <b>{brl(r.receber)}</b> • <Link href="/trabalho/agenda?f=receber">ver</Link></div>}
      {Number(par) > 0 && <div className="al">💳 Parcelas de gastos neste período: <b>{brl(par)}</b></div>}</div>
    <div className="card"><div className="ct">📊 Gastos por categoria</div>{!all.length && <div className="emp">Sem gastos neste período.</div>}
      {all.map(([c, v]) => <div key={c}><div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{c}</span><span>{brl(v)}</span></div><div className="bar"><i style={{ width: `${Math.round(v / max * 100)}%` }} /></div></div>)}</div>
    <div className="card"><div className="ct">📝 Atendimentos</div>
      <div className="g2"><div className="kpi"><span>Agendados</span><strong>{r.totalAt}</strong></div><div className="kpi"><span>Taxa de atendimento</span><strong>{r.totalAt ? `${Math.round(r.doneAt / r.totalAt * 100)}%` : '—'}</strong></div>
        <div className="kpi"><span>Orçamentos</span><strong>{r.orc}</strong></div><div className="kpi"><span>Ocorrências</span><strong>{r.oco}</strong></div></div></div>
    <form action={addEntry} className="card"><div className="ct">Lançar</div>
      <select name="type"><option value="gasto">🧾 Gasto</option><option value="ganho">💰 Ganho avulso</option></select>
      <input name="description" placeholder="Descrição (ex.: material, pedágio)" required maxLength={80} />
      <div className="row"><Money /><input name="date" type="date" defaultValue={today()} max={today()} required /></div>
      <div className="row"><select name="category"><Opts items={TCAT} /></select><input name="client" placeholder="Cliente (opcional)" maxLength={80} /></div>
      <label>Parcelas (gasto no cartão)</label><input name="parcels" type="number" min="1" max="24" defaultValue="1" /><button>+ Registrar</button></form>
    <div className="card"><div className="ct">Lançamentos do período</div>{!rows.length && <div className="emp">Nenhum lançamento neste período.</div>}
      {rows.map((e) => <div className="it" key={e.id}><div className="b"><div className="t"><span>{e.description}</span><span>{e.type === 'gasto' ? '-' : '+'}{brl(e.amount)}</span></div>
        <small>{dmy(e.d)} • {e.type === 'gasto' ? e.category : 'Ganho'}{e.client ? ` • ${e.client}` : ''}</small>
        <Del type="entry" id={e.id} warn={e.parcel_total > 1 ? 'Apaga todas as parcelas.' : undefined} /></div></div>)}</div></>;
}
