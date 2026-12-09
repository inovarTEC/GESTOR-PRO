import { redirect } from 'next/navigation';
import { currentUser } from '@/server/auth';
import { signOut } from '@/server/actions';
export default async function Page() {
  const u = await currentUser();
  if (!u) redirect('/entrar');
  const dias = Math.max(0, Math.ceil((new Date(u.trial_ends_at) - Date.now()) / 864e5));
  return <><h1>Seu painel</h1><p>{u.email}</p>
    <p>{dias ? `Teste com tudo liberado: faltam ${dias} dias.` : 'Seu teste terminou.'}</p>
    <p><a href="/planos">Ver planos</a></p><p><a href="/pessoal">Abrir área Pessoal</a></p><p><a href="/trabalho">Abrir área Profissional</a></p>
    <form action={signOut}><button>Sair</button></form></>;
}
