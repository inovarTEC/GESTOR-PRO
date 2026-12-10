import Link from 'next/link';
import Fields from '../fields';
import { signIn } from '@/server/actions';
export default async function Page({ searchParams }) {
  const { m } = await searchParams;
  return <><h1>Entrar</h1>
    {m && <p role="alert">Não foi possível entrar. Confira e-mail e senha. Após 5 erros, espere 15 minutos.</p>}
    <form action={signIn}><Fields /><button>Entrar</button></form><Link href="/cadastro">Criar conta</Link></>;
}
