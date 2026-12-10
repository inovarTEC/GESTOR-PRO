'use server';
import { guard } from './planos';
import { revalidatePath } from 'next/cache';
import { q } from './db';
import { requireUser, month, today } from './user';
import { text, id, int, money, ok, oneOf, monthKey } from './valid';

const done = () => revalidatePath('/pessoal', 'layout');
const BILL_KINDS = ['cartao', 'agua', 'luz', 'internet', 'outra'];

// Toda consulta filtra pelo usuário logado: ninguém altera dados de outra conta.
async function run(sql, params) {
  const u = await requireUser();
  await q(sql, [u.id, ...params]);
  done();
}

export async function addBill(f) {
  await guard('bills');
  const name = text(f, 'name'), day = int(f, 'day', 0, 99, 0), amount = money(f, 'amount', { allowZero: true });
  if (!name || day < 1 || day > 31 || !ok(amount)) return;
  await run('insert into bills (user_id,name,due_day,amount,kind) values ($1,$2,$3,$4,$5)', [name, day, amount, oneOf(f, 'kind', BILL_KINDS, 'outra')]);
}
export async function editBill(f) {
  const name = text(f, 'name'), day = int(f, 'day', 0, 99, 0), amount = money(f, 'amount', { allowZero: true });
  if (!name || day < 1 || day > 31 || !ok(amount)) return;
  await run('update bills set name=$3,due_day=$4,amount=$5,kind=$6 where user_id=$1 and id=$2', [id(f), name, day, amount, oneOf(f, 'kind', BILL_KINDS, 'outra')]);
}
// Valor só deste mês (ex.: conta de luz), sem mexer no valor padrão.
export async function setBillMonth(f) {
  const m = monthKey(text(f, 'month', 7)) ?? month(), a = money(f, 'amount', { allowZero: true });
  if (!ok(a)) return;
  await run(`insert into bill_months (bill_id,user_id,month,amount) select id,$1,$3,$4 from bills where user_id=$1 and id=$2
    on conflict (bill_id,month) do update set amount=$4`, [id(f), m, a]);
}
export async function toggleBill(f) {
  const m = monthKey(text(f, 'month', 7)) ?? month();
  await run(`insert into bill_months (bill_id,user_id,month,paid_on) select id,$1,$3,$4::date from bills where user_id=$1 and id=$2
    on conflict (bill_id,month) do update set paid_on = case when bill_months.paid_on is null then $4::date end`, [id(f), m, today()]);
}
export async function addList(f) {
  await guard('lists');
  const name = text(f, 'name'), kind = oneOf(f, 'kind', ['compra', 'servico'], null);
  if (!name || !kind) return;
  await run('insert into lists (user_id,name,kind) values ($1,$2,$3)', [name, kind]);
}
export async function addItem(f) {
  const t = text(f, 'text'), price = money(f, 'price', { allowZero: true });
  if (!t) return;
  await run(`insert into list_items (list_id,text,price) select id,$3,$4 from lists where user_id=$1 and id=$2
    and (select count(*) from list_items where list_id=$2) < 300`, [id(f), t, ok(price) && price > 0 ? price : null]);
}
// Lápis do item: quantidade, unidade e preço (unitário ou total; o outro é calculado).
export async function editItem(f) {
  const qty = Number(String(f.get('qty') ?? '').replace(',', '.')), unit = text(f, 'unit', 10), unitP = money(f, 'unit_price', { allowZero: true }), tot = money(f, 'price', { allowZero: true });
  const qv = qty > 0 && qty < 100000 ? qty : null;
  const price = ok(tot) && tot > 0 ? tot : ok(unitP) && unitP > 0 && qv ? Math.round(unitP * qv * 100) / 100 : null;
  await run('update list_items i set text=$3, qty=$4, unit=$5, price=$6 from lists l where l.id=i.list_id and l.user_id=$1 and i.id=$2',
    [id(f), text(f, 'text') || 'Item', qv, unit, price]);
}
export async function toggleItem(f) {
  await run('update list_items i set done = not done from lists l where l.id=i.list_id and l.user_id=$1 and i.id=$2', [id(f)]);
}
export async function remove(f) {
  const sql = {
    bill: 'delete from bills where user_id=$1 and id=$2',
    list: 'delete from lists where user_id=$1 and id=$2',
    item: 'delete from list_items i using lists l where l.id=i.list_id and l.user_id=$1 and i.id=$2',
  }[text(f, 'type')];
  if (sql) await run(sql, [id(f)]);
}
