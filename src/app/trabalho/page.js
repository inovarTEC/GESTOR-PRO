import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { addAppointment, setStatus, togglePaid } from '@/server/trabalho';
import Drop from './drop';
const kinds = { servico: 'Serviço', orcamento: 'Orçamento', ocorrencia: 'Ocorrência' };
const states = { agendado: 'Agendado', atendido: 'Atendido', nao: 'Não atendido' };
const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default async function Page() {
  const u = await requireUser();
  const clients = await q('select id,name from clients where user_id=$1 order by name', [u.id]);
  const rows = await q("select a.id,a.kind,a.status,a.amount,a.paid_on,c.name,to_char(a.starts_at,'DD/MM/YYYY HH24:MI') as at from appointments a join clients c on c.id=a.client_id where a.user_id=$1 order by (a.status<>'agendado'), a.starts_at limit 200", [u.id]);
  return <><h1>Agenda</h1>
    {!clients.length ? <p><a href="/trabalho/clientes">Cadastre um cliente</a> para agendar.</p> :
      <form action={addAppointment}>
        <label>Cliente<select name="client">{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Tipo<select name="kind">{Object.entries(kinds).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label>Data e hora<input name="when" type="datetime-local" required /></label>
        <label>Valor (R$)<input name="amount" type="number" min="0" step="0.01" defaultValue="0" required /></label>
        <button>Agendar</button></form>}
    {rows.map((a) => <article key={a.id}><strong>{a.name}</strong>
      <div>{a.at}, {kinds[a.kind]}, {brl(a.amount)}, {states[a.status]}{a.paid_on && ', pago'}</div>
      <form action={setStatus}><input type="hidden" name="id" value={a.id} />
        <label>Situação<select name="status" defaultValue={a.status} key={a.status}>{Object.entries(states).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <button>Salvar situação</button></form>
      {a.status === 'atendido' && <form action={togglePaid}><input type="hidden" name="id" value={a.id} />
        <button>{a.paid_on ? 'Desfazer pagamento' : 'Marcar como pago'}</button></form>}
      <Drop type="appointment" id={a.id} /></article>)}</>;
}
