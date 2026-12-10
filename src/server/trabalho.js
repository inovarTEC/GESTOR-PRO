'use server';
import { guard } from './planos';
import { revalidatePath } from 'next/cache';
import { q } from './db';
import { requireUser } from './user';

const text = (f, k) => String(f.get(k) ?? '').trim().slice(0, 80);
const id = (f, k = 'id') => Math.trunc(Number(f.get(k))) || 0;
const money = (v) => v >= 0 && v < 1e9;
const today = "(now() at time zone 'America/Recife')::date";

async function run(sql, params) {
  const u = await requireUser();
  await q(sql, [u.id, ...params]);
  revalidatePath('/trabalho', 'layout');
}
export async function addClient(f) {
  await guard('clients');
  const n = text(f, 'name');
  if (n) await run('insert into clients (user_id,name,phone,address) values ($1,$2,$3,$4)', [n, text(f, 'phone'), text(f, 'address')]);
}
export async function addAppointment(f) {
  await guard('appointments');
  const when = text(f, 'when'), kind = text(f, 'kind'), a = Number(f.get('amount'));
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when) || Number.isNaN(Date.parse(when)) || !money(a) || !['servico', 'orcamento', 'ocorrencia'].includes(kind)) return;
  await run('insert into appointments (user_id,client_id,kind,starts_at,amount) select $1,id,$3,$4,$5 from clients where user_id=$1 and id=$2', [id(f, 'client'), kind, when, a]);
}
export async function setStatus(f) {
  const s = text(f, 'status');
  if (['agendado', 'atendido', 'nao'].includes(s)) await run("update appointments set status=$3, paid_on = case when $3='atendido' then paid_on end where user_id=$1 and id=$2", [id(f), s]);
}
export async function togglePaid(f) {
  await run(`update appointments set paid_on = case when paid_on is null then ${today} end where user_id=$1 and id=$2 and status='atendido'`, [id(f)]);
}
export async function addEntry(f) {
  const type = text(f, 'type'), d = text(f, 'description'), a = Number(f.get('amount'));
  if (d && a > 0 && money(a) && ['ganho', 'gasto'].includes(type)) await run(`insert into work_entries (user_id,type,description,amount,day) values ($1,$2,$3,$4,${today})`, [type, d, a]);
}
export async function dropWork(f) {
  const table = { client: 'clients', appointment: 'appointments', entry: 'work_entries' }[text(f, 'type')];
  if (table) await run(`delete from ${table} where user_id=$1 and id=$2`, [id(f)]);
}
