'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { tx, q } from './db';
import { requireUser } from './user';
import { dump, wipe, restore, parse } from './dados';

// Restaura um backup (deste app ou da versão HTML v41). Antes, guarda uma cópia dos dados atuais para "Desfazer".
// Backups com senha são abertos no navegador; aqui chega só o conteúdo já aberto.
export async function importBackup(form) {
  const u = await requireUser();
  const raw = String(form.get('json') ?? '');
  if (!raw || raw.length > 3.5e6) redirect('/pessoal/backup?m=invalido');
  let data;
  try { data = parse(raw); } catch (e) { redirect(`/pessoal/backup?m=${e.message === 'senha' ? 'senha' : 'invalido'}`); }
  try {
    await tx(async (run) => {
      await run('select id from users where id=$1 for update', [u.id]);
      const before = await dump(run, u.id);
      await run('insert into restore_snapshots (user_id,data,created_at) values ($1,$2,now()) on conflict (user_id) do update set data=$2, created_at=now()', [u.id, JSON.stringify(before)]);
      await wipe(run, u.id);
      await restore(run, u.id, data);
    });
  } catch (e) {
    console.error('restore', e?.message);
    redirect('/pessoal/backup?m=invalido');
  }
  revalidatePath('/', 'layout');
  redirect('/pessoal/backup?m=ok');
}

export async function undoRestore() {
  const u = await requireUser();
  const [s] = await q('select data from restore_snapshots where user_id=$1', [u.id]);
  if (!s) redirect('/pessoal/backup');
  await tx(async (run) => {
    await wipe(run, u.id);
    await restore(run, u.id, s.data);
    await run('delete from restore_snapshots where user_id=$1', [u.id]);
  });
  revalidatePath('/', 'layout');
  redirect('/pessoal/backup?m=desfeito');
}
