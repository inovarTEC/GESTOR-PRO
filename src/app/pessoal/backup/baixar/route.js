import { q } from '@/server/db';
import { currentUser } from '@/server/auth';

export async function GET() {
  const u = await currentUser();
  if (!u) return new Response('Entre na sua conta.', { status: 401 });
  const data = { at: new Date().toISOString() };
  for (const t of ['clients', 'appointments', 'work_entries', 'bills', 'vehicles', 'lists', 'expenses', 'plans', 'extras', 'goals']) {
    data[t] = await q(`select * from ${t} where user_id=$1`, [u.id]);
  }
  data.list_items = await q('select i.* from list_items i join lists l on l.id=i.list_id where l.user_id=$1', [u.id]);
  await q('insert into user_settings (user_id,last_backup) values ($1,now()) on conflict (user_id) do update set last_backup=now()', [u.id]);
  return new Response(JSON.stringify(data), { headers: {
    'content-type': 'application/json', 'cache-control': 'no-store',
    'content-disposition': 'attachment; filename="autogestor-dados.json"' } });
}
