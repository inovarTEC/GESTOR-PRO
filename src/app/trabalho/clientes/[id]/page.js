import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/server/db';
import { requireUser, today } from '@/server/user';
import { getSettings } from '@/server/queries';
import { editClient, addAppointment } from '@/server/trabalho';
import { TOTAL, KINDS, STATES } from '@/server/trabalhoQ';
import Sheet from '@/components/Sheet';
import Del from '@/components/Del';
import { Money, Opts } from '@/components/Forms';
import { brl, dmy, waLink, mapLink } from '@/lib/format';

export default async function Page({ params }) {
  const { id } = await params, cid = Math.trunc(Number(id)) || 0, u = await requireUser(), s = await getSettings(u.id);
  const [c] = await q('select * from clients where user_id=$1 and id=$2', [u.id, cid]);
  if (!c) notFound();
  const ats = await q(`select a.id,a.kind,a.status,a.paid_on,${TOTAL} total,to_char(a.starts_at,'YYYY-MM-DD') d,to_char(a.starts_at,'HH24:MI') h
    from appointments a where a.user_id=$1 and a.client_id=$2 and a.deleted_at is null order by a.starts_at desc`, [u.id, cid]);
  const pago = ats.filter((a) => a.paid_on).reduce((x, a) => x + Number(a.total), 0), rec = ats.filter((a) => a.status === 'atendido' && !a.paid_on).reduce((x, a) => x + Number(a.total), 0);
  const map = mapLink(s.maps, c.address);
  return <>
    <Link href="/trabalho/clientes">‹ Clientes</Link>
    <div className="card big"><strong>{c.name}</strong><small>{c.phone}{c.phone && c.address && ' • '}{c.address}</small>
      <div className="g2"><div className="kpi"><span>💰 Pago</span><strong>{brl(pago)}</strong></div><div className="kpi"><span>⏳ A receber</span><strong>{brl(rec)}</strong></div></div>
      <div className="row rw" style={{ marginTop: 8 }}>
        {c.phone && <a className="s act" href={waLink(c.phone, `Olá, ${c.name}!`)} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>}
        {map && <a className="s act" href={map} target="_blank" rel="noopener noreferrer">🗺️ Mapa</a>}
        <Sheet className="s" closeOnSubmit title="✏️ Editar cliente" label="✏️ Editar"><form action={editClient}><input type="hidden" name="id" value={cid} />
          <input name="name" defaultValue={c.name} required maxLength={80} /><input name="phone" type="tel" defaultValue={c.phone} maxLength={20} /><input name="address" defaultValue={c.address} maxLength={120} /><button>Salvar</button></form></Sheet></div></div>
    <details className="card"><summary className="ct">➕ Novo atendimento para {c.name}</summary><form action={addAppointment}><input type="hidden" name="client" value={cid} />
      <div className="row"><select name="kind"><Opts items={Object.entries(KINDS)} /></select><input name="when" type="datetime-local" required defaultValue={`${today()}T08:00`} /></div>
      <textarea name="description" placeholder="O que precisa ser feito" maxLength={300} rows={2} /><label>Valor combinado (R$)</label><Money min="0" defaultValue="0" /><button>Agendar</button></form></details>
    <div className="card"><div className="ct">📜 Histórico ({ats.length})</div>{!ats.length && <div className="emp">Nenhum atendimento.</div>}
      {ats.map((a) => <Link className="it" key={a.id} href={`/trabalho/agenda/${a.id}`}><div className="b"><div className="t"><span>{dmy(a.d)} {a.h}</span><span>{brl(a.total)}</span></div>
        <small>{KINDS[a.kind]} • {STATES[a.status]}{a.status === 'atendido' && (a.paid_on ? ' • 💰 Pago' : ' • A receber')}</small></div></Link>)}</div>
    <div className="card"><Del type="client" id={cid} warn="Excluir apaga também todos os atendimentos deste cliente." /></div></>;
}
