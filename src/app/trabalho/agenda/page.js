import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser, today } from '@/server/user';
import { getSettings } from '@/server/queries';
import { addAppointment, undoDelete } from '@/server/trabalho';
import { TOTAL, TODAY, KINDS, STATES } from '@/server/trabalhoQ';
import TrabalhoTabs from '@/components/TrabalhoTabs';
import { Money, Opts } from '@/components/Forms';
import { brl, dmy } from '@/lib/format';
const base = 'a.deleted_at is null';
const where = {
  hoje: `not a.archived and a.status in ('agendado','andamento') and a.starts_at::date = ${TODAY}`,
  proximos: `not a.archived and a.status in ('agendado','andamento') and a.starts_at::date > ${TODAY}`,
  atendidos: "not a.archived and a.status='atendido'",
  nao: `not a.archived and (a.status='nao' or (a.status in ('agendado','andamento') and a.starts_at::date < ${TODAY}))`,
  receber: "a.status='atendido' and a.paid_on is null",
  arquivados: 'a.archived',
};
const nomes = { hoje: 'Hoje', proximos: 'Próximos', atendidos: 'Atendidos', nao: 'Não atendidos', receber: 'A receber', arquivados: 'Arquivados' };
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const plusDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export default async function Page({ searchParams }) {
  const sp = await searchParams, u = await requireUser(), t = today(), s = await getSettings(u.id);
  const filtro = where[sp.f] ? sp.f : 'hoje', vis = ['semana', 'mes'].includes(sp.v) ? sp.v : 'lista';
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(sp.dia ?? '') ? sp.dia : null, ref = /^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? '') ? sp.d : t;
  const clients = await q('select id,name from clients where user_id=$1 order by name', [u.id]);
  const [n] = await q(`select ${Object.entries(where).map(([k, w]) => `count(*) filter (where ${w}) as ${k}`).join(',')} from appointments a where a.user_id=$1 and ${base}`, [u.id]);
  const cond = dia ? `a.starts_at::date = '${dia}'::date` : where[filtro];
  const rows = vis === 'lista' ? await q(`select a.id,a.kind,a.status,a.paid_on,a.archived,${TOTAL} as total,c.name,to_char(a.starts_at,'YYYY-MM-DD') d,to_char(a.starts_at,'HH24:MI') h,
    a.starts_at::date < ${TODAY} and a.status in ('agendado','andamento') as late from appointments a join clients c on c.id=a.client_id
    where a.user_id=$1 and ${base} and ${cond} order by a.starts_at ${filtro === 'atendidos' || filtro === 'receber' ? 'desc' : ''} limit 200`, [u.id]) : [];
  // Visão semana/mês: contagem por dia. Vermelho quando chega ao "dia cheio".
  let grid = [];
  if (vis !== 'lista') {
    const start = vis === 'semana' ? plusDays(ref, -new Date(`${ref}T00:00:00Z`).getUTCDay()) : `${ref.slice(0, 7)}-01`;
    const len = vis === 'semana' ? 7 : new Date(Date.UTC(+ref.slice(0, 4), +ref.slice(5, 7), 0)).getUTCDate();
    const cnt = await q(`select to_char(a.starts_at,'YYYY-MM-DD') d, count(*) c from appointments a where a.user_id=$1 and ${base} and a.status<>'nao'
      and a.starts_at::date between $2::date and $2::date + $3 group by 1`, [u.id, start, len - 1]);
    const map = Object.fromEntries(cnt.map((r) => [r.d, Number(r.c)]));
    grid = Array.from({ length: len }, (_, i) => { const d = plusDays(start, i); return { d, c: map[d] ?? 0, wd: new Date(`${d}T00:00:00Z`).getUTCDay() }; });
    grid.prev = vis === 'semana' ? plusDays(start, -7) : plusDays(start, -1).slice(0, 8) + '01';
    grid.next = plusDays(start, len);
  }
  return <><TrabalhoTabs atual="/trabalho/agenda" />
    {sp.desfazer && <form action={undoDelete} className="al"><input type="hidden" name="id" value={Number(sp.desfazer) || 0} />🗑 Atendimento excluído. <button className="s">↩ Desfazer</button></form>}
    <details className="card"><summary className="ct">➕ Novo atendimento</summary>
      <form action={addAppointment}>
        <label>Cliente</label><select name="client" defaultValue="0"><option value="0">— Cliente novo (digite abaixo) —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <div className="row"><input name="client_name" placeholder="Nome do cliente novo" maxLength={80} /><input name="phone" type="tel" placeholder="Telefone" maxLength={20} /></div>
        <div className="row"><select name="kind"><Opts items={Object.entries(KINDS)} /></select><input name="when" type="datetime-local" required defaultValue={`${t}T08:00`} /></div>
        <input name="address" placeholder="Endereço ou link do mapa" maxLength={120} />
        <textarea name="description" placeholder="O que precisa ser feito" maxLength={300} rows={2} />
        <label>Valor combinado (R$, opcional)</label><Money min="0" defaultValue="0" /><button>Agendar</button></form></details>
    <div className="seg">{[['lista', '📋 Lista'], ['semana', '🗓️ Semana'], ['mes', '📆 Mês']].map(([k, v]) => <Link key={k} href={`/trabalho/agenda?v=${k}`} className={k === vis ? 'on' : ''}>{v}</Link>)}</div>
    {vis !== 'lista' && <div className="card"><div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <Link className="ib" href={`/trabalho/agenda?v=${vis}&d=${grid.prev}`}>‹</Link><strong>{vis === 'semana' ? `${dmy(grid[0].d)} a ${dmy(grid.at(-1).d)}` : dmy(grid[0].d).slice(3)}</strong><Link className="ib" href={`/trabalho/agenda?v=${vis}&d=${grid.next}`}>›</Link></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginTop: 8 }}>
        {vis === 'mes' && Array.from({ length: grid[0].wd }, (_, i) => <span key={`x${i}`} />)}
        {grid.map((g) => <Link key={g.d} href={`/trabalho/agenda?dia=${g.d}`} style={{ padding: 6, borderRadius: 8, textAlign: 'center', fontSize: 12,
          background: g.wd === 0 ? 'rgba(128,128,128,.2)' : g.c >= s.full_day ? 'rgba(220,38,38,.25)' : g.c ? 'rgba(22,163,74,.2)' : 'transparent', outline: g.d === t ? '2px solid var(--ac)' : 'none' }}>
          {DIAS[g.wd]}<br /><b>{g.d.slice(8)}</b><br />{g.c || ''}</Link>)}</div>
      <small>Vermelho: {s.full_day} ou mais atendimentos (dia cheio). Expediente: seg–sex 8h–18h, sáb 8h–12h.</small></div>}
    {vis === 'lista' && <>{!dia ? <div className="chips">{Object.entries(nomes).map(([k, v]) => <Link key={k} href={`/trabalho/agenda?f=${k}`}><button className={k === filtro ? 'mini on' : 'mini'} style={{ borderRadius: 20, padding: '6px 12px' }}>{v} {n[k]}</button></Link>)}</div>
      : <div className="al">Dia {dmy(dia)} • <Link href="/trabalho/agenda">ver todos</Link></div>}
    <div className="card">{!rows.length && <div className="emp">Nenhum atendimento aqui.</div>}
      {rows.map((a) => <Link className="it" key={a.id} href={`/trabalho/agenda/${a.id}`}><div className="b"><div className="t"><span>{a.name}</span><span>{brl(a.total)}</span></div>
        <small>{dmy(a.d)} {a.h} • {KINDS[a.kind]} • {a.late ? '⏰ Atrasado' : STATES[a.status]}{a.status === 'atendido' && (a.paid_on ? ' • 💰 Pago' : ' • A receber')}{a.archived ? ' • 📦' : ''}</small></div></Link>)}</div></>}</>;
}
