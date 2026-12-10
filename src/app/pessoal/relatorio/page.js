import { redirect } from 'next/navigation';
import { q } from '@/server/db';
import { access } from '@/server/planos';
import { requireUser, month } from '@/server/user';
import PrintButton from '@/components/PrintButton';
import { brl } from '@/lib/format';
export default async function Page() {
  const u = await requireUser();
  if (!(await access(u)).pessoal) redirect('/planos?limite=relatorios');
  const rows = await q("select to_char(e.spent_on,'DD/MM') d, e.description, e.amount, coalesce(v.name,e.category,'Casa') o from expenses e left join vehicles v on v.id=e.vehicle_id where e.user_id=$1 and to_char(e.spent_on,'YYYY-MM')=$2 order by e.spent_on", [u.id, month()]);
  const bills = await q('select name,due_day,amount from bills where user_id=$1 order by due_day', [u.id]);
  const sum = (a) => a.reduce((s, r) => s + Number(r.amount), 0);
  return <div className="card"><div className="ct">Relatório de despesas: {month().split('-').reverse().join('/')}</div><PrintButton />
    <h3>Gastos</h3><table><tbody>{rows.map((r, i) => <tr key={i}><td>{r.d}</td><td>{r.description}</td><td>{r.o}</td><td>{brl(r.amount)}</td></tr>)}</tbody></table>
    <p><b>Total de gastos: {brl(sum(rows))}</b></p>
    <h3>Contas mensais</h3><table><tbody>{bills.map((b, i) => <tr key={i}><td>Dia {b.due_day}</td><td>{b.name}</td><td>{brl(b.amount)}</td></tr>)}</tbody></table>
    <p><b>Total de contas: {brl(sum(bills))}</b></p></div>;
}
