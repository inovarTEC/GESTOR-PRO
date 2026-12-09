import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { addExpense } from '@/server/plano';
import Drop from '../drop';
const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default async function Page() {
  const u = await requireUser();
  const rows = await q("select e.id, e.description, e.amount, to_char(e.spent_on,'DD/MM/YYYY') as day, v.name as vehicle from expenses e left join vehicles v on v.id=e.vehicle_id where e.user_id=$1 and to_char(e.spent_on,'YYYY-MM')=$2 order by e.spent_on desc, e.id desc", [u.id, month()]);
  const vehicles = await q('select id,name from vehicles where user_id=$1 order by id', [u.id]);
  return <><h1>Gastos do mês</h1><p>Total: {brl(rows.reduce((s, r) => s + Number(r.amount), 0))}</p>
    <form action={addExpense}>
      <label>Descrição<input name="description" required maxLength={80} /></label>
      <label>Valor (R$)<input name="amount" type="number" min="0.01" step="0.01" required /></label>
      <label>Data<input name="date" type="date" required /></label>
      <label>De onde é o gasto<select name="vehicle"><option value="0">Casa ou dia a dia</option>
        {vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
      <button>Adicionar gasto</button></form>
    {rows.map((r) => <article key={r.id}><strong>{r.description}</strong>
      <div>{r.day}, {brl(r.amount)}, {r.vehicle ?? 'Casa ou dia a dia'}</div><Drop type="expense" id={r.id} /></article>)}</>;
}
