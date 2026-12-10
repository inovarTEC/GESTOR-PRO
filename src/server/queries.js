import { q } from './db';
import { month } from './user';
const n = (v) => Number(v);
export async function resumo(uid) {
  const m = month(), [y, mo] = m.split('-').map(Number), prev = new Date(Date.UTC(y, mo - 2, 1)).toISOString().slice(0, 7);
  const [p = { salary: 0, save_pct: 10, invest_pct: 10 }] = await q('select * from plans where user_id=$1', [uid]);
  const ex = (cond, mm) => `coalesce((select sum(amount) from expenses where user_id=$1 and ${cond} and to_char(spent_on,'YYYY-MM')=${mm}),0)`;
  const [r] = await q(`select
    coalesce((select sum(amount) from extras where user_id=$1 and (freq='mensal' or (freq='unico' and month=$2))),0)
    + coalesce((select sum(amount)*52/12 from extras where user_id=$1 and freq='semanal'),0) as extra,
    coalesce((select sum(amount) from bills where user_id=$1),0) as bills,
    coalesce((select sum(amount) from bills where user_id=$1 and paid_month=$2),0) as paid,
    ${ex('vehicle_id is not null', '$2')} as veh, ${ex('vehicle_id is null', '$2')} as home,
    ${ex('vehicle_id is not null', '$3')} as veh_l, ${ex('vehicle_id is null', '$3')} as home_l,
    coalesce((select sum(total) from purchases where user_id=$1 and to_char(bought_on,'YYYY-MM')=$2),0) as buy,
    coalesce((select sum(total) from purchases where user_id=$1 and to_char(bought_on,'YYYY-MM')=$3),0) as buy_l`, [uid, m, prev]);
  const income = n(p.salary) + n(r.extra), home = n(r.home) + n(r.buy), used = n(r.bills) + n(r.veh) + home;
  const save = income * p.save_pct / 100, invest = income * p.invest_pct / 100;
  return { plan: p, extra: n(r.extra), income, bills: n(r.bills), billsOpen: n(r.bills) - n(r.paid), veh: n(r.veh), home, homeExp: n(r.home), buy: n(r.buy),
    used, save, invest, free: income - save - invest - used, lastVeh: n(r.veh_l), lastHome: n(r.home_l) + n(r.buy_l) };
}
export async function getSettings(uid) {
  const [s] = await q('select * from user_settings where user_id=$1', [uid]);
  return s ?? { profession: '', display_name: '', phone: '', maps: 'apple', last_backup: null };
}
