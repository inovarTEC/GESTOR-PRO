'use server';
import { revalidatePath } from 'next/cache';
import { tx, q } from './db';
import { requireUser, today } from './user';
const id = (f) => Math.trunc(Number(f.get('id'))) || 0;

export async function finishPurchase(f) {
  const u = await requireUser(), total = Number(f.get('total'));
  if (!(total >= 0 && total < 1e9)) return;
  await tx(async (run) => {
    const [l] = await run("select name from lists where user_id=$1 and id=$2 and kind='compra'", [u.id, id(f)]);
    const done = l ? await run('select id,text from list_items where list_id=$1 and done', [id(f)]) : [];
    if (!done.length) return;
    const [p] = await run('insert into purchases (user_id,name,total,bought_on) values ($1,$2,$3,$4) returning id', [u.id, l.name, total, today()]);
    for (const i of done) await run('insert into pantry (user_id,purchase_id,name) values ($1,$2,$3)', [u.id, p.id, i.text]);
    await run('delete from list_items where list_id=$1 and done', [id(f)]);
  });
  revalidatePath('/pessoal', 'layout');
}
export async function consume(f) {
  const u = await requireUser();
  await q('update pantry set consumed = not consumed where user_id=$1 and id=$2', [u.id, id(f)]);
  revalidatePath('/pessoal', 'layout');
}
export async function dropCasa(f) {
  const u = await requireUser(), t = { purchase: 'purchases', pantry: 'pantry' }[String(f.get('type'))];
  if (t) await q(`delete from ${t} where user_id=$1 and id=$2`, [u.id, id(f)]);
  revalidatePath('/pessoal', 'layout');
}
