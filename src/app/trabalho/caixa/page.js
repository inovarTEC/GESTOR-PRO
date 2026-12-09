import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { addEntry } from '@/server/trabalho';
import Drop from '../drop';
const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default async function Page() {
  const u = await requireUser();
  const rows = await q("select id,type,description,amount,to_char(day,'DD/MM') as at from work_entries where user_id=$1 and to_char(day,'YYYY-MM')=$2 order by day desc,id desc", [u.id, month()]);
  const [{ paid }] = await q("select coalesce(sum(amount),0) as paid from appointments where user_id=$1 and to_char(paid_on,'YYYY-MM')=$2", [u.id, month()]);
  const sum = (t) => rows.filter((r) => r.type === t).reduce((s, r) => s + Number(r.amount), 0);
  return <><h1>Resultado do mês</h1>
    <p>Atendimentos pagos: {brl(paid)}</p><p>Outros ganhos: {brl(sum('ganho'))}</p><p>Gastos: {brl(sum('gasto'))}</p>
    <p><strong>Resultado: {brl(Number(paid) + sum('ganho') - sum('gasto'))}</strong></p>
    <form action={addEntry}>
      <label>Tipo<select name="type"><option value="gasto">Gasto</option><option value="ganho">Ganho extra</option></select></label>
      <label>Descrição<input name="description" required maxLength={80} /></label>
      <label>Valor (R$)<input name="amount" type="number" min="0.01" step="0.01" required /></label>
      <button>Lançar</button></form>
    {rows.map((r) => <article key={r.id}>{r.at}, {r.type}: {r.description}, {brl(r.amount)}<Drop type="entry" id={r.id} /></article>)}</>;
}
