import { q } from './db';
import { month, today } from './user';
import { addMonths, dueDate } from '@/lib/format';
import { split, plusMonths } from './valid';
const n = (v) => Number(v) || 0;

// Parcelas de seguro e financiamento que vencem no mês (só dos veículos do uso pedido).
export async function vehicleParcels(uid, m, usage = 'pessoal') {
  const ins = await q(`select s.*, to_char(s.first_due,'YYYY-MM-DD') fd, v.name vname from vehicle_insurance s join vehicles v on v.id=s.vehicle_id where s.user_id=$1 and v.usage=$2`, [uid, usage]);
  const fin = await q(`select f.*, to_char(f.first_due,'YYYY-MM-DD') fd, v.name vname from vehicle_financing f join vehicles v on v.id=f.vehicle_id where f.user_id=$1 and v.usage=$2`, [uid, usage]);
  const refs = new Set((await q("select ref from expenses where user_id=$1 and ref is not null", [uid])).map((r) => r.ref));
  const out = [];
  for (const s of ins) {
    const P = split(n(s.total), s.parcels);
    for (let i = 0; i < s.parcels; i++) {
      const due = plusMonths(s.fd, i);
      if (due.startsWith(m)) out.push({ type: 'seg', vid: s.vehicle_id, n: i, due, amount: P[i], name: `Seguro ${s.vname} (${i + 1}/${s.parcels})`, paid: refs.has(`seg:${s.vehicle_id}:${i}`) });
    }
  }
  for (const f of fin) {
    for (let i = f.paid_before; i < f.parcels; i++) {
      const due = plusMonths(f.fd, i);
      if (due.startsWith(m)) out.push({ type: 'fin', vid: f.vehicle_id, n: i, due, amount: n(f.parcel), name: `Financiamento ${f.vname} (${i + 1}/${f.parcels})`, paid: refs.has(`fin:${f.vehicle_id}:${i}`) });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

export async function billsOf(uid, m) {
  const rows = await q(`select b.id,b.name,b.due_day,b.kind,b.amount as base,coalesce(bm.amount,b.amount) as amount,bm.amount is not null as custom,
    to_char(bm.paid_on,'YYYY-MM-DD') as paid_on from bills b left join bill_months bm on bm.bill_id=b.id and bm.month=$2 where b.user_id=$1 order by b.due_day,b.id`, [uid, m]);
  return rows.map((b) => ({ ...b, due: dueDate(m, b.due_day) }));
}

export async function resumo(uid, m = month()) {
  const prev = addMonths(m, -1);
  const [p = { salary: 0, save_pct: 10, invest_pct: 10 }] = await q('select * from plans where user_id=$1', [uid]);
  const veh = (mm) => `coalesce((select sum(e.amount) from expenses e join vehicles v on v.id=e.vehicle_id where e.user_id=$1 and v.usage='pessoal' and not e.pending and to_char(e.spent_on,'YYYY-MM')=${mm}),0)`;
  const home = (mm) => `coalesce((select sum(amount) from expenses where user_id=$1 and vehicle_id is null and to_char(spent_on,'YYYY-MM')=${mm}),0)`;
  const buy = (mm) => `coalesce((select sum(total) from purchases where user_id=$1 and to_char(bought_on,'YYYY-MM')=${mm}),0)`;
  const [r] = await q(`select
    coalesce((select sum(amount) from extras where user_id=$1 and (freq='mensal' or (freq='unico' and month=$2))),0)
    + coalesce((select sum(amount)*52/12 from extras where user_id=$1 and freq='semanal'),0) as extra,
    ${veh('$2')} as veh, ${home('$2')} as home, ${buy('$2')} as buy, ${veh('$3')} as veh_l, ${home('$3')} as home_l, ${buy('$3')} as buy_l,
    coalesce((select sum(coalesce(bm.amount,b.amount)) from bill_months bm join bills b on b.id=bm.bill_id where bm.user_id=$1 and bm.month=$3 and bm.paid_on is not null),0) as bills_l`, [uid, m, prev]);
  const bills = await billsOf(uid, m), parcels = await vehicleParcels(uid, m);
  const billsTotal = bills.reduce((s, b) => s + n(b.amount), 0), billsPaid = bills.filter((b) => b.paid_on).reduce((s, b) => s + n(b.amount), 0);
  const parcelsOpen = parcels.filter((x) => !x.paid).reduce((s, x) => s + x.amount, 0);
  const income = n(p.salary) + n(r.extra), homeT = n(r.home) + n(r.buy);
  const used = billsTotal + parcelsOpen + n(r.veh) + homeT;
  const save = income * p.save_pct / 100, invest = income * p.invest_pct / 100;
  return { plan: p, extra: n(r.extra), income, bills: billsTotal, billsPaid, billsOpen: billsTotal - billsPaid + parcelsOpen, parcels, billList: bills,
    veh: n(r.veh), home: homeT, homeExp: n(r.home), buy: n(r.buy), used, save, invest, limit: income - save - invest,
    free: income - save - invest - used, lastVeh: n(r.veh_l), lastHome: n(r.home_l) + n(r.buy_l), lastBills: n(r.bills_l) };
}

// Cartão do mês: parcelas que caem neste mês e quantas ainda faltam.
export async function cardMonth(uid, m = month()) {
  const [r] = await q(`select coalesce(sum(e.amount) filter (where to_char(e.spent_on,'YYYY-MM')=$2),0) as now, count(*) filter (where to_char(e.spent_on,'YYYY-MM')=$2) as qty,
    count(*) filter (where to_char(e.spent_on,'YYYY-MM')>$2) as left from expenses e left join vehicles v on v.id=e.vehicle_id
    where e.user_id=$1 and e.parcel_total>1 and (v.id is null or v.usage='pessoal')`, [uid, m]);
  return { now: n(r.now), qty: n(r.qty), left: n(r.left) };
}

// Alertas da área pessoal (o sino).
export async function alertasPessoal(uid, s) {
  const t = today(), m = month(), r = await resumo(uid, m), out = [];
  const days = (d) => Math.round((Date.parse(d) - Date.parse(t)) / 864e5);
  for (const b of r.billList.filter((b) => !b.paid_on)) {
    const d = days(b.due);
    if (d < 0) out.push(['🔴', `${b.name}: venceu em ${b.due.split('-').reverse().join('/')}`, '/pessoal/casa?aba=contas']);
    else if (d === 0) out.push(['🟠', `${b.name}: vence hoje`, '/pessoal/casa?aba=contas']);
    else if (d <= 3) out.push(['🟡', `${b.name}: vence em ${d} dia(s)`, '/pessoal/casa?aba=contas']);
  }
  for (const x of r.parcels.filter((x) => !x.paid && days(x.due) <= 3)) out.push(['🟡', `${x.name}: vence ${x.due.split('-').reverse().join('/')}`, `/pessoal/veiculos/${x.vid}?aba=seguro`]);
  const ends = await q("select v.id,v.name,to_char(s.ends_on,'DD/MM/YYYY') d from vehicle_insurance s join vehicles v on v.id=s.vehicle_id where s.user_id=$1 and v.usage='pessoal' and s.ends_on between $2::date and $2::date + 30", [uid, t]);
  for (const e of ends) out.push(['🛡️', `Seguro do ${e.name} termina em ${e.d}. Renove.`, `/pessoal/veiculos/${e.id}?aba=seguro`]);
  const rem = await q("select v.id,v.name,r.name rn, r.last_km + r.every_km - v.km as left from vehicle_reminders r join vehicles v on v.id=r.vehicle_id where r.user_id=$1 and v.usage='pessoal' and v.km>0 and r.last_km + r.every_km - v.km <= 500", [uid]);
  for (const x of rem) out.push([x.left <= 0 ? '🔴' : '🟡', `${x.rn} (${x.name}): ${x.left <= 0 ? 'vencida' : `faltam ${x.left} km`}`, `/pessoal/veiculos/${x.id}?aba=oficina`]);
  if (r.income > 0 && r.limit > 0) {
    const spent = r.used;
    if (spent > r.limit) out.push(['⚠️', 'Seus gastos passaram do limite do Plano.', '/pessoal/plano']);
    else if (spent > r.limit * 0.9) out.push(['⚠️', 'Você já usou mais de 90% do limite do Plano.', '/pessoal/plano']);
  }
  const last = r.lastVeh + r.lastHome + r.lastBills;
  if (last > 0 && r.veh + r.home + r.billsPaid > last) out.push(['📈', 'O gasto deste mês já superou o mês passado inteiro.', '/pessoal/plano']);
  const cats = await q(`select category, sum(amount) filter (where to_char(spent_on,'YYYY-MM')=$2) a, sum(amount) filter (where to_char(spent_on,'YYYY-MM')=$3) b
    from expenses where user_id=$1 and vehicle_id is null group by category`, [uid, m, addMonths(m, -1)]);
  for (const c of cats) if (n(c.b) > 0 && n(c.a) - n(c.b) >= 30 && n(c.a) > n(c.b) * 1.3) out.push(['📊', `${c.category || 'Outros'} subiu ${Math.round((n(c.a) / n(c.b) - 1) * 100)}% sobre o mês passado.`, '/pessoal/casa']);
  const [{ items }] = await q('select count(*) items from list_items i join lists l on l.id=i.list_id where l.user_id=$1 and not i.done', [uid]);
  if (n(items)) out.push(['📋', `${items} item(ns) pendente(s) nas listas.`, '/pessoal/casa#listas']);
  const [{ tasks }] = await q("select count(*) tasks from vehicle_tasks t join vehicles v on v.id=t.vehicle_id where t.user_id=$1 and not t.done and v.usage='pessoal'", [uid]);
  if (n(tasks)) out.push(['🔧', `${tasks} pendência(s) na oficina.`, '/pessoal/veiculos']);
  const pend = await q("select count(*) c from expenses e join vehicles v on v.id=e.vehicle_id where e.user_id=$1 and e.pending and v.usage='pessoal'", [uid]);
  if (n(pend[0].c)) out.push(['⏳', `${pend[0].c} orçamento(s) de oficina aguardando pagamento.`, '/pessoal/veiculos']);
  if (s && (!s.last_backup || Date.now() - new Date(s.last_backup) > s.backup_every * 864e5)) out.push(['💾', 'Está na hora de fazer o backup dos seus dados.', '/pessoal/backup']);
  return out;
}

export async function getSettings(uid) {
  const [s] = await q('select * from user_settings where user_id=$1', [uid]);
  return s ?? { profession: '', display_name: '', phone: '', maps: 'apple', last_backup: null, full_day: 4, backup_every: 15, onboarded: false };
}
