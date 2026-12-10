'use server';
import { guard } from './planos';
import { revalidatePath } from 'next/cache';
import { q, tx } from './db';
import { requireUser, month, today } from './user';
import { text, id, int, money, ok, oneOf, date, monthKey, split, plusMonths, groupKey } from './valid';

async function run(sql, params) {
  const u = await requireUser();
  await q(sql, [u.id, ...params]);
  revalidatePath('/pessoal', 'layout');
}
const CATS = ['Mercado', 'Lanche na rua', 'Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Outros'];
const PAYS = ['À vista', 'Cartão de crédito', 'Débito', 'Pix'];
const GOAL_KINDS = ['reserva', 'carro', 'moto', 'viagem', 'casa', 'estudo', 'outro'];

// Gasto do dia a dia (casa). Cada formulário começa em 1 parcela e com a data de hoje.
export async function addExpense(f) {
  const u = await requireUser();
  const d = text(f, 'description'), a = money(f, 'amount'), day = date(f, 'date', { noFuture: true, dflt: today() });
  const cat = oneOf(f, 'category', CATS, 'Outros'), pay = oneOf(f, 'payment', PAYS, 'À vista');
  const n = pay === 'Cartão de crédito' ? int(f, 'parcels', 1, 24, 1) : 1;
  if (!d || !ok(a) || !day) return;
  const P = split(a, n), g = n > 1 ? groupKey() : null;
  await tx(async (r) => {
    for (let i = 0; i < n; i++) {
      await r(`insert into expenses (user_id,description,amount,spent_on,category,payment,group_key,parcel_no,parcel_total) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [u.id, n > 1 ? `${d} (${i + 1}/${n})` : d, P[i], plusMonths(day, i), cat, pay, g, i + 1, n]);
    }
  });
  revalidatePath('/pessoal', 'layout');
}
export async function savePlan(f) {
  const s = money(f, 'salary', { allowZero: true }), g = int(f, 'save', -1, 101, -1), i = int(f, 'invest', -1, 101, -1);
  if (!ok(s) || !(g >= 0 && i >= 0 && g + i <= 100)) return;
  await run('insert into plans values ($1,$2,$3,$4) on conflict (user_id) do update set salary=$2, save_pct=$3, invest_pct=$4', [s, g, i]);
}
export async function addExtra(f) {
  const n = text(f, 'name'), a = money(f, 'amount'), fr = oneOf(f, 'freq', ['mensal', 'semanal', 'unico'], null);
  if (!n || !ok(a) || !fr) return;
  await run('insert into extras (user_id,name,amount,freq,month) values ($1,$2,$3,$4,$5)', [n, a, fr, month()]);
}
export async function addGoal(f) {
  await guard('goals');
  const n = text(f, 'name'), t = money(f, 'target'), s = money(f, 'saved', { allowZero: true }), d = monthKey(text(f, 'deadline', 7));
  if (!n || !ok(t) || !ok(s) || !d) return;
  await run('insert into goals (user_id,name,target,saved,deadline,kind,place) select $1,$2,$3,$4,$5,$6,$7 where (select count(*) from goals where user_id=$1) < 3',
    [n, t, s, d, oneOf(f, 'kind', GOAL_KINDS, 'outro'), text(f, 'place', 60)]);
}
export async function setSaved(f) {
  const s = money(f, 'saved', { allowZero: true });
  if (ok(s)) await run('update goals set saved=$3 where user_id=$1 and id=$2', [id(f), s]);
}
// "+ Guardei": soma ao valor guardado.
export async function addSaved(f) {
  const s = money(f, 'value');
  if (ok(s)) await run('update goals set saved=least(saved+$3, 10000000) where user_id=$1 and id=$2', [id(f), s]);
}
export async function drop(f) {
  const u = await requireUser(), t = text(f, 'type');
  if (t === 'expense') {
    const [r] = await q('select group_key from expenses where user_id=$1 and id=$2', [u.id, id(f)]);
    if (r?.group_key) await q('delete from expenses where user_id=$1 and group_key=$2', [u.id, r.group_key]);
    else await q('delete from expenses where user_id=$1 and id=$2', [u.id, id(f)]);
  } else {
    const table = { extra: 'extras', goal: 'goals' }[t];
    if (table) await q(`delete from ${table} where user_id=$1 and id=$2`, [u.id, id(f)]);
  }
  revalidatePath('/pessoal', 'layout');
}
