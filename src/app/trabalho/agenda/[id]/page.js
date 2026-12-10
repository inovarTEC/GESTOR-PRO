import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/server/db';
import { requireUser, today } from '@/server/user';
import { getSettings } from '@/server/queries';
import { updateAppointment, arrive, leave, setStatus, togglePaid, archive, softDelete, reschedule, addApItem, toggleCharge } from '@/server/trabalho';
import { KINDS, STATES } from '@/server/trabalhoQ';
import Sheet from '@/components/Sheet';
import Del from '@/components/Del';
import PrintButton from '@/components/PrintButton';
import { Money, Opts } from '@/components/Forms';
import { brl, dmy, waLink, mapLink } from '@/lib/format';
const Hid = ({ id }) => <input type="hidden" name="id" value={id} />;

export default async function Page({ params }) {
  const { id } = await params, aid = Math.trunc(Number(id)) || 0, u = await requireUser(), s = await getSettings(u.id);
  const [a] = await q(`select a.*, c.name, c.phone, c.address caddr, to_char(a.starts_at,'YYYY-MM-DD"T"HH24:MI') w, to_char(a.starts_at,'YYYY-MM-DD') d, to_char(a.starts_at,'HH24:MI') h,
    to_char(a.arrived_at,'HH24:MI') ah, to_char(a.left_at,'HH24:MI') lh, to_char(a.paid_on,'YYYY-MM-DD') pd from appointments a join clients c on c.id=a.client_id
    where a.user_id=$1 and a.id=$2 and a.deleted_at is null`, [u.id, aid]);
  if (!a) notFound();
  const items = await q('select * from appointment_items where user_id=$1 and appointment_id=$2 order by kind desc,id', [u.id, aid]);
  const srv = items.filter((i) => i.kind === 'servico'), mat = items.filter((i) => i.kind === 'material');
  const total = Number(a.amount) + items.filter((i) => i.charge).reduce((x, i) => x + Number(i.amount), 0);
  const place = a.location || a.address || a.caddr, map = mapLink(s.maps, place), quote = a.kind === 'orcamento';
  const lines = [...(Number(a.amount) ? [`• Valor combinado: ${brl(a.amount)}`] : []), ...srv.map((i) => `• ${i.description}: ${brl(i.amount)}`), ...mat.filter((i) => i.charge).map((i) => `• ${i.description} (material): ${brl(i.amount)}`)];
  const msg = `${quote ? 'Orçamento' : a.paid_on ? 'Recibo' : 'Atendimento'} - ${s.display_name || 'AutoGestor Pro'}\nCliente: ${a.name}\nData: ${dmy(a.d)} ${a.h}\n${a.description ? `${a.description}\n` : ''}${lines.join('\n')}\nTotal: ${brl(total)}${a.paid_on ? `\nPago em ${dmy(a.pd)}` : ''}`;
  const late = ['agendado', 'andamento'].includes(a.status) && a.d < today();
  return <>
    <Link href="/trabalho/agenda" className="noprint">‹ Agenda</Link>
    <div className="card big"><div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}><strong>{a.name}</strong><strong>{brl(total)}</strong></div>
      <small>{KINDS[a.kind]} • {dmy(a.d)} {a.h} • {late ? '⏰ Atrasado' : STATES[a.status]}{a.archived ? ' • 📦 Arquivado' : ''}</small>
      {a.description && <p>{a.description}</p>}
      {(a.ah || a.lh) && <small>Chegou {a.ah ?? '—'} • Saiu {a.lh ?? '—'}</small>}
      <div className="row rw noprint" style={{ marginTop: 8 }}>
        {['agendado', 'andamento'].includes(a.status) && a.status !== 'andamento' && <form action={arrive}><Hid id={aid} /><button className="s">📍 Cheguei</button></form>}
        {['agendado', 'andamento'].includes(a.status) && <form action={leave}><Hid id={aid} /><button className="s">🚪 Saí (atendido)</button></form>}
        {a.phone && <a className="s act" href={waLink(a.phone, msg)} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>}
        {a.phone && <a className="s act" href={`tel:${a.phone.replace(/[^\d+]/g, '')}`}>📞 Ligar</a>}
        {map && <a className="s act" href={map} target="_blank" rel="noopener noreferrer">🗺️ Mapa</a>}</div></div>

    {a.status === 'atendido' && <div className="card noprint"><div className="ct">💰 Pagamento</div>
      {a.paid_on ? <form action={togglePaid}><Hid id={aid} /><small>Pago em {dmy(a.pd)}.</small><button className="s">Desfazer pagamento</button></form>
        : <form action={togglePaid}><Hid id={aid} /><div className="row"><input name="date" type="date" defaultValue={today()} max={today()} required /><button className="s">Marcar como pago</button></div></form>}</div>}

    <div className="card"><div className="ct">🛠️ Serviços</div>
      {!srv.length && <div className="emp">Nenhum serviço.</div>}
      {srv.map((i) => <div className="it" key={i.id}><div className="b"><div className="t"><span>{i.description}</span><span>{brl(i.amount)}</span></div><span className="noprint"><Del type="apitem" id={i.id} label="🗑" /></span></div></div>)}
      <form action={addApItem} className="noprint"><Hid id={aid} /><input type="hidden" name="kind" value="servico" /><div className="row"><input name="description" placeholder="Serviço" required maxLength={80} /><Money min="0" /><button className="s">+</button></div></form>
      <div className="ct" style={{ marginTop: 10 }}>🧱 Materiais</div>
      {!mat.length && <div className="emp">Nenhum material.</div>}
      {mat.map((i) => <div className="it" key={i.id}><div className="b"><div className="t"><span>{i.description}</span><span>{brl(i.amount)}</span></div>
        <form action={toggleCharge} className="noprint"><Hid id={i.id} /><button className="s">{i.charge ? '✅ Cobrar do cliente' : '⬜ Não cobrar (só custo)'}</button></form><span className="noprint"><Del type="apitem" id={i.id} label="🗑" /></span></div></div>)}
      <form action={addApItem} className="noprint"><Hid id={aid} /><input type="hidden" name="kind" value="material" /><div className="row"><input name="description" placeholder="Material" required maxLength={80} /><Money min="0" /></div>
        <label><input type="checkbox" name="charge" defaultChecked /> Cobrar do cliente</label><button className="s">+ Material</button></form>
      <div className="t" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 18 }}><span>Total para o cliente</span><b>{brl(total)}</b></div>
      <small>O material entra como gasto do trabalho quando o atendimento está Atendido.</small></div>

    <div className="card"><div className="ct">🧾 {quote ? 'Orçamento' : 'Recibo'}</div>
      <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{msg}{s.phone ? `\nContato: ${s.phone}` : ''}</pre><PrintButton /></div>

    <div className="card noprint"><div className="ct">⚙️ Ações</div>
      <Sheet className="s" closeOnSubmit title="✏️ Editar atendimento" label="✏️ Editar"><form action={updateAppointment}><Hid id={aid} />
        <div className="row"><select name="kind" defaultValue={a.kind}><Opts items={Object.entries(KINDS)} /></select><input name="when" type="datetime-local" defaultValue={a.w} required /></div>
        <input name="address" placeholder="Endereço" defaultValue={a.address} maxLength={120} /><input name="location" placeholder="Link do mapa (opcional)" defaultValue={a.location} maxLength={300} />
        <textarea name="description" defaultValue={a.description} maxLength={300} rows={2} /><label>Valor combinado (R$)</label><Money min="0" defaultValue={a.amount} /><button>Salvar</button></form></Sheet>
      <Sheet className="s" closeOnSubmit title="📅 Reagendar" label="📅 Reagendar"><form action={reschedule}><Hid id={aid} /><small>Este fica como Não atendido e um novo é criado com os mesmos itens.</small>
        <input name="when" type="datetime-local" required defaultValue={a.w} /><button>Reagendar</button></form></Sheet>
      <form action={setStatus}><Hid id={aid} /><div className="row"><select name="status" defaultValue={a.status}><Opts items={Object.entries(STATES)} /></select><button className="s">Mudar status</button></div></form>
      <form action={archive}><Hid id={aid} /><button className="s">{a.archived ? '📤 Desarquivar' : '📦 Arquivar'}</button></form>
      <details className="del"><summary>🗑 Excluir</summary><form action={softDelete}><Hid id={aid} /><small>Você poderá desfazer logo em seguida.</small><button>Confirmar exclusão</button></form></details>
      <Link href={`/trabalho/clientes/${a.client_id}`}>👤 Ver ficha do cliente</Link></div></>;
}
