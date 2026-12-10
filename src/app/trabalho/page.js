import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { resultado, TOTAL, TODAY } from '@/server/trabalhoQ';
import { brl, dmy } from '@/lib/format';
const atalhos = [['📅', 'Novo atendimento', '/trabalho/agenda'], ['💰', 'Ganho', '/trabalho/caixa'], ['🧾', 'Gasto rápido', '/trabalho/caixa'], ['📋', 'Checklist', '/trabalho/ferramentas'], ['🚘', 'Veículo', '/trabalho/veiculos'], ['👷', 'Quanto cobrar', '/trabalho/ferramentas']];

export default async function Page() {
  const u = await requireUser(), r = await resultado(u.id, month());
  const todo = await q(`select a.id,a.status,a.paid_on,c.name,${TOTAL} total,to_char(a.starts_at,'YYYY-MM-DD') d,to_char(a.starts_at,'HH24:MI') h, a.starts_at::date < ${TODAY} late
    from appointments a join clients c on c.id=a.client_id where a.user_id=$1 and a.deleted_at is null and not a.archived
    and ((a.status in ('agendado','andamento') and a.starts_at::date <= ${TODAY}) or (a.status='atendido' and a.paid_on is null)) order by a.starts_at limit 20`, [u.id]);
  return <>
    <div className="card"><div className="ct">🧭 Visão geral do mês</div>
      {r.gain || r.cost ? <p>Neste mês você faturou <b>{brl(r.gain)}</b>, gastou <b>{brl(r.cost)}</b> e ficou com <b style={{ color: 'var(--ac)' }}>{brl(r.profit)}</b>{r.margin !== null && ` (margem ${r.margin}%)`}.</p>
        : <p>Nenhum ganho ou gasto do trabalho neste mês. Registre um atendimento ou um ganho para ver o lucro.</p>}
      <div className="g2"><div className="kpi"><span>🛠️ Ganhos</span><strong>{brl(r.gain)}</strong></div><div className="kpi"><span>🧰 Gastos</span><strong>{brl(r.cost)}</strong></div>
        <div className="kpi"><span>📈 Lucro</span><strong>{brl(r.profit)}</strong></div><div className="kpi"><span>⏳ A receber</span><strong>{brl(r.receber)}</strong></div></div></div>
    <div className="card"><div className="ct">⚡ Atalhos</div>
      <div className="g2">{atalhos.map(([i, t, h]) => <Link key={t} className="act" href={h}><strong>{i} {t}</strong></Link>)}</div></div>
    <div className="card"><div className="ct">🔔 Agenda e pendências</div>
      {!todo.length && <div className="emp">Nenhuma pendência por enquanto.</div>}
      {todo.map((a) => <Link className="al" key={a.id} href={`/trabalho/agenda/${a.id}`} style={{ display: 'block' }}>
        {a.status === 'atendido' ? `💰 Receber ${brl(a.total)} de ${a.name}` : `${a.late ? '⏰ Atrasado: ' : '📅 '}Atender ${a.name} (${dmy(a.d)} ${a.h})`}</Link>)}</div></>;
}
