import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { savePlan, addExtra, addGoal, setSaved } from '@/server/plano';
import Drop from '../drop';
const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const index = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));

export default async function Page() {
  const u = await requireUser(), now = month();
  const [plan = { salary: 0, save_pct: 10, invest_pct: 10 }] = await q('select * from plans where user_id=$1', [u.id]);
  const extras = await q('select * from extras where user_id=$1 order by id', [u.id]);
  const goals = await q('select * from goals where user_id=$1 order by id', [u.id]);
  const [{ used }] = await q("select coalesce((select sum(amount) from bills where user_id=$1),0) + coalesce((select sum(amount) from expenses where user_id=$1 and to_char(spent_on,'YYYY-MM')=$2),0) as used", [u.id, now]);
  const income = Number(plan.salary) + extras.reduce((s, e) =>
    s + (e.freq === 'semanal' ? e.amount * 52 / 12 : e.freq === 'mensal' || e.month === now ? Number(e.amount) : 0), 0);
  const save = income * plan.save_pct / 100, invest = income * plan.invest_pct / 100;
  return <><h1>Plano do mês</h1>
    <p>Renda: {brl(income)}</p><p>Guardar: {brl(save)}. Investir: {brl(invest)}.</p>
    <p>Contas e gastos: {brl(used)}</p><p><strong>Livre para gastar: {brl(income - save - invest - used)}</strong></p>
    <form action={savePlan} key={`${plan.salary}-${plan.save_pct}-${plan.invest_pct}`}>
      <label>Salário (R$)<input name="salary" type="number" min="0" step="0.01" defaultValue={plan.salary} required /></label>
      <label>Guardar (%)<input name="save" type="number" min="0" max="100" defaultValue={plan.save_pct} required /></label>
      <label>Investir (%)<input name="invest" type="number" min="0" max="100" defaultValue={plan.invest_pct} required /></label>
      <button>Salvar plano</button></form>
    <h2>Ganhos extras</h2>
    {extras.map((e) => <article key={e.id}>{e.name}: {brl(e.amount)} ({e.freq === 'unico' ? `só em ${e.month}` : e.freq})<Drop type="extra" id={e.id} /></article>)}
    <form action={addExtra}>
      <label>Nome<input name="name" required maxLength={80} /></label>
      <label>Valor (R$)<input name="amount" type="number" min="0.01" step="0.01" required /></label>
      <label>Frequência<select name="freq"><option value="unico">Só este mês</option><option value="semanal">Semanal</option><option value="mensal">Mensal</option></select></label>
      <button>Adicionar ganho</button></form>
    <h2>Objetivos</h2>
    {goals.map((g) => {
      const left = Math.max(0, g.target - g.saved), months = Math.max(1, index(g.deadline) - index(now) + 1);
      return <article key={g.id}><strong>{g.name}</strong>
        <div>Meta {brl(g.target)} até {g.deadline.split('-').reverse().join('/')}</div>
        <div>{!left ? 'Meta alcançada.' : index(g.deadline) < index(now) ? `Prazo vencido. Faltam ${brl(left)}.` : `Guardar ${brl(left / months)} por mês.`}</div>
        <form action={setSaved}><input type="hidden" name="id" value={g.id} />
          <label>Já guardado (R$)<input name="saved" type="number" min="0" step="0.01" defaultValue={g.saved} key={g.saved} required /></label>
          <button>Atualizar</button></form>
        <Drop type="goal" id={g.id} /></article>;
    })}
    {goals.length < 3 && <form action={addGoal}>
      <label>Objetivo<input name="name" required maxLength={80} /></label>
      <label>Valor da meta (R$)<input name="target" type="number" min="0.01" step="0.01" required /></label>
      <label>Já guardado (R$)<input name="saved" type="number" min="0" step="0.01" defaultValue="0" required /></label>
      <label>Prazo<input name="deadline" type="month" required /></label>
      <button>Criar objetivo</button></form>}</>;
}
