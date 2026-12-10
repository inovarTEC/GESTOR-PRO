import Link from 'next/link';
import { cookies } from 'next/headers';
import { requireUser } from '@/server/user';
import { setTheme } from '@/server/tema';
import { signOut } from '@/server/actions';
const temas = { executivo: 'Executivo', noturno: 'Noturno', facil: 'Fácil de ler' };
export default async function Page() {
  const u = await requireUser(), atual = (await cookies()).get('tema')?.value ?? 'noturno';
  return <><h1>⚙️ Ajustes</h1><p>{u.email}</p>
    <div className="card"><div className="ct">Visual</div>
      <form action={setTheme} className="seg">{Object.entries(temas).map(([k, n]) => <button key={k} name="tema" value={k} className={k === atual ? 'on' : ''} style={{ margin: 0, width: 'auto' }}>{n}</button>)}</form></div>
    <div className="card"><div className="ct">Seus dados</div>
      <p><Link href="/pessoal/backup">💾 Backup e importação</Link></p><p><Link href="/planos">⭐ Planos</Link></p></div>
    <form action={signOut}><button className="s">Sair</button></form>
    <p><Link href="/pessoal">← Voltar</Link></p></>;
}
