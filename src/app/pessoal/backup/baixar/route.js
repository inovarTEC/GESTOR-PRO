import { q } from '@/server/db';
import { currentUser } from '@/server/auth';
import { dump, pack } from '@/server/dados';

// Backup completo (todas as áreas) com soma de verificação.
export async function GET() {
  const u = await currentUser();
  if (!u) return new Response('Entre na sua conta.', { status: 401 });
  const file = pack(await dump(q, u.id));
  await q('insert into user_settings (user_id,last_backup) values ($1,now()) on conflict (user_id) do update set last_backup=now()', [u.id]);
  const d = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(file), { headers: {
    'content-type': 'application/json', 'cache-control': 'no-store',
    'content-disposition': `attachment; filename="autogestor-backup-${d}.json"` } });
}
