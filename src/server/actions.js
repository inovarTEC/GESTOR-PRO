'use server';
import { redirect } from 'next/navigation';
import { q } from './db';
import { token, sha, hashPassword, checkPassword, createSession, endSession } from './auth';
import { sendConfirmation } from './email';

const read = (f) => ({
  email: String(f.get('email') ?? '').trim().toLowerCase().slice(0, 200),
  password: String(f.get('password') ?? '').slice(0, 200),
});

export async function signUp(form) {
  const { email, password } = read(form);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) redirect('/cadastro?m=dados');
  await q('insert into users (email) values ($1) on conflict (email) do nothing', [email]);
  const [u] = await q('select id, confirmed_at from users where email=$1', [email]);
  const recent = await q("select 1 from confirmations where user_id=$1 and created_at > now() - interval '1 minute'", [u.id]);
  let failed = false;
  if (!u.confirmed_at && !recent.length) {
    const t = token();
    await q('insert into confirmations (token_hash,user_id,password_hash) values ($1,$2,$3)', [sha(t), u.id, hashPassword(password)]);
    try { await sendConfirmation(email, t); }
    catch (e) { console.error(e); failed = true; await q('delete from confirmations where token_hash=$1', [sha(t)]); }
  }
  redirect(failed ? '/cadastro?m=envio' : '/cadastro?m=ok');
}

export async function confirmEmail(form) {
  const t = String(form.get('token') ?? '');
  const { password } = read(form);
  const [c] = await q("select user_id, password_hash from confirmations where token_hash=$1 and created_at > now() - interval '24 hours'", [sha(t)]);
  if (!c || !checkPassword(password, c.password_hash)) redirect(`/confirmar?token=${encodeURIComponent(t)}&m=erro`);
  await q("update users set password_hash=$2, confirmed_at=now(), trial_ends_at=now() + interval '14 days' where id=$1 and confirmed_at is null", [c.user_id, c.password_hash]);
  await q('delete from confirmations where user_id=$1', [c.user_id]);
  await createSession(c.user_id);
  redirect('/pessoal');
}

export async function signIn(form) {
  const { email, password } = read(form);
  const [u] = await q('select id, password_hash, locked_until > now() as locked from users where email=$1 and confirmed_at is not null', [email]);
  if (!u || u.locked) redirect('/entrar?m=erro');
  if (!checkPassword(password, u.password_hash)) {
    await q("update users set failed_logins = case when failed_logins>=4 then 0 else failed_logins+1 end, locked_until = case when failed_logins>=4 then now() + interval '15 minutes' else locked_until end where id=$1", [u.id]);
    redirect('/entrar?m=erro');
  }
  await q('update users set failed_logins=0, locked_until=null where id=$1', [u.id]);
  await createSession(u.id);
  redirect('/pessoal');
}

export async function signOut() {
  await endSession();
  redirect('/entrar');
}
