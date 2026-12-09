import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { addBill, toggleBill } from '@/server/pessoal';
import Remove from './remove';
const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default async function Page() {
  const u = await requireUser();
  const bills = await q('select * from bills where user_id=$1 order by due_day, id', [u.id]);
  const open = bills.filter((b) => b.paid_month !== month()).reduce((s, b) => s + Number(b.amount), 0);
  return <><h1>Contas do mês</h1><p>Falta pagar: {brl(open)}</p>
    {!bills.length && <p>Cadastre sua primeira conta abaixo.</p>}
    {bills.map((b) => <article key={b.id}>
      <strong>{b.name}</strong><div>Vence dia {b.due_day}, {brl(b.amount)}</div>
      <form action={toggleBill}><input type="hidden" name="id" value={b.id} />
        <button>{b.paid_month === month() ? 'Paga. Desfazer' : 'Marcar como paga'}</button></form>
      <Remove type="bill" id={b.id} />
    </article>)}
    <form action={addBill}>
      <label>Nome da conta<input name="name" required maxLength={80} /></label>
      <label>Dia do vencimento<input name="day" type="number" min="1" max="31" required /></label>
      <label>Valor (R$)<input name="amount" type="number" min="0" step="0.01" required /></label>
      <button>Adicionar conta</button></form></>;
}
