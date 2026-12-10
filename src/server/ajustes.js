'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { q, tx } from './db';
import { requireUser } from './user';
const text = (f, k, n = 80) => String(f.get(k) ?? '').trim().slice(0, n);

export async function saveProfile(f) {
  const u = await requireUser();
  await q(`insert into user_settings (user_id,profession,display_name,phone) values ($1,$2,$3,$4)
    on conflict (user_id) do update set profession=$2, display_name=$3, phone=$4`, [u.id, text(f, 'profession', 60), text(f, 'display_name'), text(f, 'phone', 20)]);
  revalidatePath('/', 'layout');
}
export async function setMaps(f) {
  const m = text(f, 'maps');
  if (!['apple', 'google', 'waze'].includes(m)) return;
  const u = await requireUser();
  await q('insert into user_settings (user_id,maps) values ($1,$2) on conflict (user_id) do update set maps=$2', [u.id, m]);
  revalidatePath('/', 'layout');
}
export async function wipeAll(f) {
  if (text(f, 'confirm').toUpperCase() !== 'APAGAR') redirect('/pessoal?m=nao-apagado');
  const u = await requireUser();
  await tx(async (run) => {
    for (const t of ['work_entries', 'clients', 'goals', 'extras', 'plans', 'expenses', 'lists', 'vehicles', 'bills']) await run(`delete from ${t} where user_id=$1`, [u.id]);
  });
  redirect('/pessoal');
}
