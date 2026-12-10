import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { resumo } from '@/server/queries';
import { savePlan, addExtra, addGoal, setSaved } from '@/server/plano';
import Sheet from '@/components/Sheet';
import Del from '@/components/Del';
import { brl } from '@/lib/format';
const index = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));
const cmp = (now, last) => (last ? `${now >= last ? '↑' : '↓'} ${Math.abs(Math.round((now - last) / last * 100))}% vs ${brl(last)}` : 'sem base');

export default async function Page() {
  const u = await requireUser(), now = month(), r = await resumo(u.id), p = r.plan;
  const extras = await q('select * from extras where user_id=$1 order by id', [u.id]);
  const goals = await q('select * from goals where user_id=$1 order by id', [u.id]);
  const nome = new Date().toLocaleDateString('pt-BR', { month: 'long', timeZone: 'America/Recife' });
  const spent = r.used - r.billsOpen, pct = r.income ? Math.min(100, Math.round(r.used / r.income * 100)) : 0;
  return <>
    <form action={savePlan} className="card" key={`${p.salary}-${p.save_pct}-${p.invest_pct}`}><div className="ct">💼 Minha renda</div>
      <label>Salário fixo mensal (R$)</label><input name="salary" type="number" min="0" step="0.01" defaultValue={p.salary} required />
      <div className="row"><div><label>Guardar (%)</label><input name="save" type="number" min="0" max="100" defaultValue={p.save_pct} required /></div>
        <div><label>Investir (%)</label><input name="invest" type="number" min="0" max="100" defaultValue={p.invest_pct} required /></div></div>
      <div className="al">Gastar: <b>{100 - p.save_pct - p.invest_pct}%</b> ({brl(r.income - r.save - r.invest)}) • Guardar: <b>{brl(r.save)}</b> • Investir: <b>{brl(r.invest)}</b></div>
      <button>Salvar plano</button></form>
    <div className="card"><div className="ct">Ganhos extras</div>{extras.map((e) => <div className="it" key={e.id}><div className="b"><div className="t"><span>{e.name}</span><span>{brl(e.amount)}</span></div><small>{e.freq === 'unico' ? `só em ${e.month}` : e.freq === 'semanal' ? 'toda semana' : 'todo mês'}</small><Del type="extra" id={e.id} /></div></div>)}</div>
    <form action={addExtra} className="card"><div className="ct">+ Ganho extra</div><input name="name" placeholder="Ex.: bico, freelance, venda..." required maxLength={80} />
      <div className="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required />
        <select name="freq"><option value="semanal">Toda semana</option><option value="mensal">Todo mês</option><option value="unico">Só este mês</option></select></div><button className="s">+ Adicionar ganho extra</button></form>
    <div className="card"><div className="ct">🎯 Meus objetivos</div>
      {!goals.length && <div className="emp">Guarde para um sonho: carro, viagem, reserva de emergência... Crie seu primeiro objetivo.</div>}
      {goals.map((g) => { const left = Math.max(0, g.target - g.saved), months = Math.max(1, index(g.deadline) - index(now) + 1);
        return <div className="it" key={g.id}><div className="b"><div className="t"><span>{g.name}</span><span>{brl(g.target)}</span></div>
          <small>{!left ? 'Meta alcançada.' : index(g.deadline) < index(now) ? `Prazo vencido. Faltam ${brl(left)}.` : `Guardar ${brl(left / months)} por mês até ${g.deadline.split('-').reverse().join('/')}.`}</small>
          <form action={setSaved}><input type="hidden" name="id" value={g.id} /><div className="row"><input name="saved" type="number" min="0" step="0.01" defaultValue={g.saved} key={g.saved} required /><button className="s">Atualizar</button></div></form><Del type="goal" id={g.id} /></div></div>; })}
      {goals.length < 3 && <Sheet className="act" closeOnSubmit title="🎯 Novo objetivo" label={<strong>+ Novo objetivo</strong>}>
        <form action={addGoal}><input name="name" placeholder="Objetivo (ex.: moto, viagem)" required maxLength={80} />
          <div className="row"><input name="target" type="number" min="0.01" step="0.01" placeholder="Meta (R$)" required /><input name="saved" type="number" min="0" step="0.01" defaultValue="0" required /></div>
          <label>Prazo</label><input name="deadline" type="month" required /><button>Criar objetivo</button></form></Sheet>}</div>
    <div className="card"><div className="ct">📊 Plano de {nome}</div>
      <div className="it"><div className="b"><div className="t"><span>💰 Renda do mês</span><span>{brl(r.income)}</span></div></div></div>
      <div className="it"><div className="b"><div className="t"><span>🧾 Já gasto (veículos pessoais, casa e contas)</span><span>{brl(spent)}</span></div></div></div>
      <div className="it"><div className="b"><div className="t"><span>⏳ Ainda vai sair (contas e seguros)</span><span>{brl(r.billsOpen)}</span></div></div></div>
      <div className="bar"><i style={{ width: `${pct}%` }} /></div>
      <div className="al">{r.free >= 0 ? '✅' : '⚠️'} Você {r.free >= 0 ? 'ainda pode gastar' : 'passou do plano em'} <b>{brl(Math.abs(r.free))}</b>{r.free >= 0 && ' sem sair do plano'}.</div>
      <div className="al">🌱 Sobra projetada: <b>{brl(r.income - r.used)}</b>. Dá para guardar {brl(r.save)} e investir {brl(r.invest)}.</div>
      <div className="ct" style={{ marginTop: 12 }}>Comparado ao mês passado</div>
      <div className="it"><div className="b"><div className="t"><span>🚘 Veículos</span><span>{brl(r.veh)} <small>({cmp(r.veh, r.lastVeh)})</small></span></div></div></div>
      <div className="it"><div className="b"><div className="t"><span>🏠 Casa</span><span>{brl(r.home)} <small>({cmp(r.home, r.lastHome)})</small></span></div></div></div>
      <div className="it"><div className="b"><div className="t"><span>💳 Contas</span><span>{brl(r.bills)} <small>(sem base)</small></span></div></div></div></div></>;
}
