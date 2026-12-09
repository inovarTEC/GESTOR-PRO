'use server';
import { guard } from './planos';
import { revalidatePath } from 'next/cache';
import { q } from './db';
import { requireUser, month } from './user';

const text = (f, k) => String(f.get(k) ?? '').trim().slice(0, 80);
const int = (f, k) => Math.trunc(Number(f.get(k))) || 0;
const done = () => revalidatePath('/pessoal', 'layout');

// Toda consulta filtra pelo usuário logado: ninguém altera dados de outra conta.
async function run(sql, params) {
  const u = await requireUser();
  await q(sql, [u.id, ...params]);
  done();
}

export async function addBill(f) {
  await guard('bills');
  const name = text(f, 'name'), day = int(f, 'day'), amount = Number(f.get('amount'));
  if (!name || day < 1 || day > 31 || !(amount >= 0 && amount < 1e9)) return;
  await run('insert into bills (user_id,name,due_day,amount) values ($1,$2,$3,$4)', [name, day, amount]);
}
export async function toggleBill(f) {
  await run('update bills set paid_month = case when paid_month=$3 then null else $3 end where user_id=$1 and id=$2', [int(f, 'id'), month()]);
}
export async function addVehicle(f) {
  await guard('vehicles');
  const name = text(f, 'name'), kind = text(f, 'kind'), km = int(f, 'km');
  if (!name || !['carro', 'moto', 'bike'].includes(kind) || km < 0 || km > 5e6) return;
  await run('insert into vehicles (user_id,kind,name,km) values ($1,$2,$3,$4)', [kind, name, km]);
}
export async function setKm(f) {
  const km = int(f, 'km');
  if (km < 0 || km > 5e6) return;
  await run('update vehicles set km=$3 where user_id=$1 and id=$2', [int(f, 'id'), km]);
}
export async function addList(f) {
  await guard('lists');
  const name = text(f, 'name'), kind = text(f, 'kind');
  if (!name || !['compra', 'servico'].includes(kind)) return;
  await run('insert into lists (user_id,name,kind) values ($1,$2,$3)', [name, kind]);
}
export async function addItem(f) {
  const t = text(f, 'text');
  if (!t) return;
  await run('insert into list_items (list_id,text) select id,$3 from lists where user_id=$1 and id=$2', [int(f, 'id'), t]);
}
export async function toggleItem(f) {
  await run('update list_items i set done = not done from lists l where l.id=i.list_id and l.user_id=$1 and i.id=$2', [int(f, 'id')]);
}
export async function remove(f) {
  const sql = {
    bill: 'delete from bills where user_id=$1 and id=$2',
    vehicle: 'delete from vehicles where user_id=$1 and id=$2',
    list: 'delete from lists where user_id=$1 and id=$2',
    item: 'delete from list_items i using lists l where l.id=i.list_id and l.user_id=$1 and i.id=$2',
  }[text(f, 'type')];
  if (sql) await run(sql, [int(f, 'id')]);
}
