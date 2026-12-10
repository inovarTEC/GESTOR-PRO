'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { q, tx } from './db';
import { requireUser } from './user';
import { text, int, oneOf } from './valid';
import { wipe } from './dados';

const upsert = async (uid, col, val) => {
  await q(`insert into user_settings (user_id,${col}) values ($1,$2) on conflict (user_id) do update set ${col}=$2`, [uid, val]);
  revalidatePath('/', 'layout');
};
export async function saveProfile(f) {
  const u = await requireUser();
  await q(`insert into user_settings (user_id,profession,display_name,phone) values ($1,$2,$3,$4)
    on conflict (user_id) do update set profession=$2, display_name=$3, phone=$4`, [u.id, text(f, 'profession', 60), text(f, 'display_name'), text(f, 'phone', 20)]);
  revalidatePath('/', 'layout');
}
export async function setMaps(f) {
  const m = oneOf(f, 'maps', ['apple', 'google', 'waze'], null);
  if (m) await upsert((await requireUser()).id, 'maps', m);
}
export async function setFullDay(f) { await upsert((await requireUser()).id, 'full_day', int(f, 'full_day', 1, 20, 4)); }
export async function setBackupEvery(f) {
  const v = Number(oneOf(f, 'every', ['7', '15', '30'], '15'));
  await upsert((await requireUser()).id, 'backup_every', v);
}
// Boas-vindas: a atividade é gravada nos dois botões (corrige a atividade descartada no uso pessoal).
export async function onboarding(f) {
  const u = await requireUser(), mode = oneOf(f, 'mode', ['pessoal', 'trabalho'], 'pessoal');
  await q(`insert into user_settings (user_id,profession,onboarded) values ($1,$2,true)
    on conflict (user_id) do update set profession=case when $2<>'' then $2 else user_settings.profession end, onboarded=true`, [u.id, text(f, 'profession', 60)]);
  revalidatePath('/', 'layout');
  redirect(`/${mode}`);
}
// Duas confirmações: caixa marcada e a palavra APAGAR.
export async function wipeAll(f) {
  if (text(f, 'confirm').toUpperCase() !== 'APAGAR' || f.get('sure') !== 'on') redirect('/pessoal?m=nao-apagado');
  const u = await requireUser();
  await tx(async (run) => wipe(run, u.id));
  redirect('/pessoal?m=apagado');
}
