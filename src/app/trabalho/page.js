import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { brl } from '@/lib/format';
const atalhos = [['📅', 'Novo atendimento', '/trabalho/agenda'], ['💰', 'Ganho', '/trabalho/caixa'], ['🧾', 'Gasto rápido', '/trabalho/caixa'], ['📋', 'Checklist', '/trabalho/ferramentas']];

export default async function Page() {
  const u = await requireUser(), m = month();
  const [r] = await q(`select
    coalesce((select sum(amount) from appointments where user_id=$1 and to_char(paid_on,'YYYY-MM')=$2),0)
    + coalesce((select sum(amount) from work_entries where user_id=$1 and type='ganho' and to_char(day,'YYYY-MM')=$2),0) as gain,
    coalesce((select sum(amount) from work_entries where user_id=$1 and type='gasto' and to_char(day,'YYYY-MM')=$2),0) as cost`, [u.id, m]);
  const todo = await q(`select a.id,a.status,a.paid_on,c.name,to_char(a.starts_at,'DD/MM HH24:MI') as at from appointments a join clients c on c.id=a.client_id
    where a.user_id=$1 and ((a.status='agendado' and a.starts_at::date <= (now() at time zone 'America/Recife')::date) or (a.status='atendido' and a.paid_on is null)) order by a.starts_at limit 20`, [u.id]);
  const gain = Number(r.gain), cost = Number(r.cost);
  return <>
    <div className="card"><div className="ct">🧭 Visão geral do mês</div>
      {gain || cost ? <p>Neste mês você faturou <b>{brl(gain)}</b>, gastou <b>{brl(cost)}</b> e ficou com <b style={{ color: 'var(--ac)' }}>{brl(gain - cost)}</b>.</p>
        : <p>Nenhum ganho ou gasto do trabalho neste mês. Registre um atendimento ou um ganho para ver o lucro.</p>}
      <div className="g2"><div className="kpi"><span>🛠️ Ganhos do trabalho</span><strong>{brl(gain)}</strong></div>
        <div className="kpi"><span>🧰 Gastos do trabalho</span><strong>{brl(cost)}</strong></div>
        <div className="kpi"><span>📈 Lucro do trabalho</span><strong>{brl(gain - cost)}</strong></div></div></div>
    <div className="card"><div className="ct">⚡ Atalhos</div>
      <div className="g2">{atalhos.map(([i, t, h]) => <Link key={t} className="act" href={h}><strong>{i} {t}</strong></Link>)}</div></div>
    <div className="card"><div className="ct">🔔 Agenda e pendências</div>
      {!todo.length && <div className="emp">Nenhuma pendência por enquanto.</div>}
      {todo.map((a) => <div className="al" key={a.id}>{a.status === 'agendado' ? `Atender ${a.name} (${a.at})` : `Receber de ${a.name}`}</div>)}</div></>;
}
