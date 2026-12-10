'use server';
import { guard } from './planos';
import { revalidatePath } from 'next/cache';
import { q } from './db';
import { requireUser, month, today } from './user';

const text = (f, k) => String(f.get(k) ?? '').trim().slice(0, 80);
const num = (f, k) => Number(f.get(k));
const money = (v) => v >= 0 && v < 1e9;

async function run(sql, params) {
  const u = await requireUser();
  await q(sql, [u.id, ...params]);
  revalidatePath('/pessoal', 'layout');
}
const CATS = ['Mercado', 'Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Outros'];
const PAYS = ['À vista', 'Cartão de crédito', 'Débito', 'Pix'];
export async function addExpense(f) {
  const d = text(f, 'description'), a = num(f, 'amount'), day = text(f, 'date') || today();
  const cat = CATS.includes(text(f, 'category')) ? text(f, 'category') : '', pay = PAYS.includes(text(f, 'payment')) ? text(f, 'payment') : 'À vista';
  if (!d || !(a > 0 && money(a)) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))) return;
  await run('insert into expenses (user_id,vehicle_id,description,amount,spent_on,category,payment) values ($1,(select id from vehicles where user_id=$1 and id=$2),$3,$4,$5,$6,$7)',
    [Math.trunc(num(f, 'vehicle')) || 0, d, a, day, cat, pay]);
}
export async function savePlan(f) {
  const s = num(f, 'salary'), g = Math.trunc(num(f, 'save')), i = Math.trunc(num(f, 'invest'));
  if (!money(s) || !(g >= 0 && i >= 0 && g + i <= 100)) return;
  await run('insert into plans values ($1,$2,$3,$4) on conflict (user_id) do update set salary=$2, save_pct=$3, invest_pct=$4', [s, g, i]);
}
export async function addExtra(f) {
  const n = text(f, 'name'), a = num(f, 'amount'), fr = text(f, 'freq');
  if (!n || !(a > 0 && money(a)) || !['mensal', 'semanal', 'unico'].includes(fr)) return;
  await run('insert into extras (user_id,name,amount,freq,month) values ($1,$2,$3,$4,$5)', [n, a, fr, month()]);
}
export async function addGoal(f) {
  await guard('goals');
  const n = text(f, 'name'), t = num(f, 'target'), s = num(f, 'saved'), d = text(f, 'deadline');
  if (!n || !(t > 0 && money(t)) || !money(s) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(d)) return;
  await run('insert into goals (user_id,name,target,saved,deadline) select $1,$2,$3,$4,$5 where (select count(*) from goals where user_id=$1) < 3', [n, t, s, d]);
}
export async function setSaved(f) {
  const s = num(f, 'saved');
  if (money(s)) await run('update goals set saved=$3 where user_id=$1 and id=$2', [Math.trunc(num(f, 'id')) || 0, s]);
}
export async function drop(f) {
  const table = { expense: 'expenses', extra: 'extras', goal: 'goals' }[text(f, 'type')];
  if (table) await run(`delete from ${table} where user_id=$1 and id=$2`, [Math.trunc(num(f, 'id')) || 0]);
}
