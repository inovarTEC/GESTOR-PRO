'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
export async function setTheme(f) {
  const t = String(f.get('tema'));
  if (!['executivo', 'noturno', 'facil'].includes(t)) return;
  (await cookies()).set('tema', t, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}
