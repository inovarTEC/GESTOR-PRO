import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { addAppointment, addClient, setStatus, togglePaid } from '@/server/trabalho';
import Del from '@/components/Del';
import TrabalhoTabs from '@/components/TrabalhoTabs';
import { brl } from '@/lib/format';
const kinds = { servico: 'Serviço', orcamento: 'Orçamento', ocorrencia: 'Ocorrência' };
const states = { agendado: 'Agendado', atendido: 'Atendido', nao: 'Não atendido' };
const today = "(now() at time zone 'America/Recife')::date";
const where = { hoje: `a.status='agendado' and a.starts_at::date <= ${today}`, proximos: `a.status='agendado' and a.starts_at::date > ${today}`,
  atendidos: "a.status='atendido'", nao: "a.status='nao'" };
const nomes = { hoje: 'Hoje', proximos: 'Próximos', atendidos: 'Atendidos', nao: 'Não atendidos' };

export default async function Page({ searchParams }) {
  const { f } = await searchParams, filtro = where[f] ? f : 'hoje', u = await requireUser();
  const clients = await q('select id,name from clients where user_id=$1 order by name', [u.id]);
  const [n] = await q(`select ${Object.entries(where).map(([k, w]) => `count(*) filter (where ${w}) as ${k}`).join(',')} from appointments a where a.user_id=$1`, [u.id]);
  const rows = await q(`select a.id,a.kind,a.status,a.amount,a.paid_on,c.name,c.phone,to_char(a.starts_at,'DD/MM/YYYY HH24:MI') as at from appointments a join clients c on c.id=a.client_id where a.user_id=$1 and ${where[filtro]} order by a.starts_at limit 100`, [u.id]);
  return <><TrabalhoTabs atual="/trabalho/agenda" />
    <div className="card"><div className="ct">📅 Agenda de atendimentos</div>
      {clients.length ? <form action={addAppointment}>
        <select name="client">{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="kind">{Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label>Data e hora</label><input name="when" type="datetime-local" required />
        <label>Valor (R$)</label><input name="amount" type="number" min="0" step="0.01" defaultValue="0" required /><button>+ Novo atendimento</button></form>
        : <div className="emp">Cadastre um cliente para agendar.</div>}
      <details><summary>+ Cliente novo</summary><form action={addClient}><input name="name" placeholder="Nome" required maxLength={80} />
        <input name="phone" type="tel" placeholder="Telefone" maxLength={20} /><input name="address" placeholder="Endereço" maxLength={80} /><button className="s">Cadastrar cliente</button></form></details></div>
    <div className="chips">{Object.entries(nomes).map(([k, v]) => <Link key={k} href={`/trabalho/agenda?f=${k}`}><button className={k === filtro ? 'mini on' : 'mini'} style={{ borderRadius: 20, padding: '6px 12px' }}>{v} {n[k]}</button></Link>)}</div>
    <div className="card">{!rows.length && <div className="emp">Nenhum atendimento aqui.</div>}
      {rows.map((a) => <div className="it" key={a.id}><div className="b"><div className="t"><span>{a.name}</span><span>{brl(a.amount)}</span></div>
        <small>{a.at} • {kinds[a.kind]} • {states[a.status]}{a.paid_on && ' • pago'}</small>
        <form action={setStatus}><input type="hidden" name="id" value={a.id} /><div className="row"><select name="status" defaultValue={a.status}>{Object.entries(states).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="s">Salvar</button></div></form>
        {a.status === 'atendido' && <form action={togglePaid}><input type="hidden" name="id" value={a.id} /><button className="s">{a.paid_on ? 'Desfazer pagamento' : '💰 Marcar como pago'}</button></form>}
        <Del type="appointment" id={a.id} /></div></div>)}</div></>;
}
