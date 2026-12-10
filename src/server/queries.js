import { q } from './db';
import { month } from './user';
const n = (v) => Number(v);
export async function resumo(uid) {
  const m = month();
  const [p = { salary: 0, save_pct: 10, invest_pct: 10 }] = await q('select * from plans where user_id=$1', [uid]);
  const [r] = await q(`select
    coalesce((select sum(amount) from extras where user_id=$1 and (freq='mensal' or (freq='unico' and month=$2))),0)
    + coalesce((select sum(amount)*52/12 from extras where user_id=$1 and freq='semanal'),0) as extra,
    coalesce((select sum(amount) from bills where user_id=$1),0) as bills,
    coalesce((select sum(amount) from expenses where user_id=$1 and vehicle_id is not null and to_char(spent_on,'YYYY-MM')=$2),0) as veh,
    coalesce((select sum(amount) from expenses where user_id=$1 and vehicle_id is null and to_char(spent_on,'YYYY-MM')=$2),0) as home`, [uid, m]);
  const income = n(p.salary) + n(r.extra), used = n(r.bills) + n(r.veh) + n(r.home);
  const save = income * p.save_pct / 100, invest = income * p.invest_pct / 100;
  return { plan: p, extra: n(r.extra), income, bills: n(r.bills), veh: n(r.veh), home: n(r.home), used, save, invest, free: income - save - invest - used };
}
