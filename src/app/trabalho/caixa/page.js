import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { addEntry } from '@/server/trabalho';
import Del from '@/components/Del';
import TrabalhoTabs from '@/components/TrabalhoTabs';
import { brl } from '@/lib/format';

export default async function Page() {
  const u = await requireUser(), m = month();
  const rows = await q("select id,type,description,amount,to_char(day,'DD/MM') as at from work_entries where user_id=$1 and to_char(day,'YYYY-MM')=$2 order by day desc,id desc", [u.id, m]);
  const [a] = await q("select coalesce(sum(amount),0) as paid, count(*) filter (where kind='orcamento' and to_char(starts_at,'YYYY-MM')=$2) as orc, count(*) filter (where kind='ocorrencia' and to_char(starts_at,'YYYY-MM')=$2) as oco from appointments where user_id=$1 and (paid_on is not null and to_char(paid_on,'YYYY-MM')=$2 or to_char(starts_at,'YYYY-MM')=$2)", [u.id, m]);
  const [{ paid }] = await q("select coalesce(sum(amount),0) as paid from appointments where user_id=$1 and to_char(paid_on,'YYYY-MM')=$2", [u.id, m]);
  const sum = (t) => rows.filter((r) => r.type === t).reduce((s, r) => s + Number(r.amount), 0);
  const gain = Number(paid) + sum('ganho'), cost = sum('gasto');
  return <><TrabalhoTabs atual="/trabalho/caixa" />
    <div className="card"><div className="ct">📊 Resultado do trabalho (mês)</div>
      <div className="g2"><div className="kpi"><span>💰 Ganhos</span><strong>{brl(gain)}</strong></div><div className="kpi"><span>🧾 Gastos</span><strong>{brl(cost)}</strong></div></div>
      <div className="kpi" style={{ marginTop: 10 }}><span>✅ Lucro</span><strong>{brl(gain - cost)}</strong></div></div>
    <div className="card"><div className="ct">📝 Orçamentos e ocorrências</div>
      <div className="g2"><div className="kpi"><span>Orçamentos</span><strong>{a.orc}</strong></div><div className="kpi"><span>Ocorrências</span><strong>{a.oco}</strong></div></div></div>
    <form action={addEntry} className="card"><div className="ct">Lançar</div>
      <select name="type"><option value="ganho">💰 Ganho extra</option><option value="gasto">🧾 Gasto</option></select>
      <input name="description" placeholder="Descrição (ex.: combustível, material)" required maxLength={80} />
      <input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required /><button>+ Registrar</button></form>
    <div className="card"><div className="ct">Lançamentos do período</div>{!rows.length && <div className="emp">Nenhum lançamento neste período.</div>}
      {rows.map((r) => <div className="it" key={r.id}><div className="b"><div className="t"><span>{r.description}</span><span>{r.type === 'gasto' ? '-' : ''}{brl(r.amount)}</span></div><small>{r.at}</small><Del type="entry" id={r.id} /></div></div>)}</div></>;
}
