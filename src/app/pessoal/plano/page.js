import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { resumo } from '@/server/queries';
import { savePlan, addExtra, addGoal, setSaved } from '@/server/plano';
import Del from '@/components/Del';
import { brl } from '@/lib/format';
const index = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));

export default async function Page() {
  const u = await requireUser(), now = month(), r = await resumo(u.id), p = r.plan;
  const extras = await q('select * from extras where user_id=$1 order by id', [u.id]);
  const goals = await q('select * from goals where user_id=$1 order by id', [u.id]);
  return <>
    <div className="card"><div className="ct">📊 Plano do mês</div>
      <div className="it"><div className="b"><div className="t"><span>💰 Renda do mês</span><span>{brl(r.income)}</span></div></div></div>
      <div className="it"><div className="b"><div className="t"><span>🧾 Já gasto (veículos, casa e contas)</span><span>{brl(r.used)}</span></div></div></div>
      <div className="al">✅ Você ainda pode gastar <b>{brl(r.free)}</b> sem sair do plano.</div>
      <div className="al">🌱 Dá para guardar {brl(r.save)} e investir {brl(r.invest)}.</div></div>
    <form action={savePlan} className="card" key={`${p.salary}-${p.save_pct}-${p.invest_pct}`}><div className="ct">💼 Minha renda</div>
      <label>Salário fixo mensal (R$)</label><input name="salary" type="number" min="0" step="0.01" defaultValue={p.salary} required />
      <div className="row"><div><label>Guardar (%)</label><input name="save" type="number" min="0" max="100" defaultValue={p.save_pct} required /></div>
        <div><label>Investir (%)</label><input name="invest" type="number" min="0" max="100" defaultValue={p.invest_pct} required /></div></div>
      <button>Salvar plano</button></form>
    <div className="card"><div className="ct">Ganhos extras</div>
      {extras.map((e) => <div className="it" key={e.id}><div className="b"><div className="t"><span>{e.name}</span><span>{brl(e.amount)}</span></div><small>{e.freq === 'unico' ? `só em ${e.month}` : e.freq}</small><Del type="extra" id={e.id} /></div></div>)}
      <form action={addExtra}><input name="name" placeholder="Ex.: bico, freelance, venda..." required maxLength={80} />
        <div className="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required />
          <select name="freq"><option value="semanal">Toda semana</option><option value="mensal">Todo mês</option><option value="unico">Só este mês</option></select></div>
        <button className="s">+ Adicionar ganho extra</button></form></div>
    <div className="card"><div className="ct">🎯 Meus objetivos</div>
      {!goals.length && <div className="emp">Guarde para um sonho: carro, viagem, reserva de emergência.</div>}
      {goals.map((g) => { const left = Math.max(0, g.target - g.saved), months = Math.max(1, index(g.deadline) - index(now) + 1);
        return <div className="it" key={g.id}><div className="b"><div className="t"><span>{g.name}</span><span>{brl(g.target)}</span></div>
          <small>{!left ? 'Meta alcançada.' : index(g.deadline) < index(now) ? `Prazo vencido. Faltam ${brl(left)}.` : `Guardar ${brl(left / months)} por mês até ${g.deadline.split('-').reverse().join('/')}.`}</small>
          <form action={setSaved}><input type="hidden" name="id" value={g.id} /><div className="row"><input name="saved" type="number" min="0" step="0.01" defaultValue={g.saved} key={g.saved} required /><button className="s">Atualizar</button></div></form>
          <Del type="goal" id={g.id} /></div></div>; })}
      {goals.length < 3 && <form action={addGoal}><input name="name" placeholder="Objetivo" required maxLength={80} />
        <div className="row"><input name="target" type="number" min="0.01" step="0.01" placeholder="Meta (R$)" required /><input name="saved" type="number" min="0" step="0.01" defaultValue="0" required /></div>
        <label>Prazo</label><input name="deadline" type="month" required /><button className="s">+ Novo objetivo</button></form>}</div></>;
}
