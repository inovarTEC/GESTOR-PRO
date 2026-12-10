import { redirect } from 'next/navigation';
import { currentUser } from './auth';
export async function requireUser() {
  const u = await currentUser();
  if (!u) redirect('/entrar');
  return u;
}
export const month = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit' }).format(new Date());
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife' }).format(new Date());
