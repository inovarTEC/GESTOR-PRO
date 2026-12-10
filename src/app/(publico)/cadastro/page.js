import Link from 'next/link';
import Fields from '../fields';
import { signUp } from '@/server/actions';
const msg = {
  ok: 'Se este e-mail ainda não tiver conta confirmada, o link chegará em instantes. Veja também o spam. Para pedir outro, espere 1 minuto.',
  dados: 'Informe um e-mail válido e uma senha com pelo menos 8 caracteres.',
  envio: 'O e-mail não pôde ser enviado. Tente de novo em alguns minutos.',
  descartavel: 'Use um e-mail pessoal ou profissional; e-mails temporários não são aceitos.',
  limite: 'Muitos cadastros deste endereço. Tente de novo mais tarde.',
};
export default async function Page({ searchParams }) {
  const { m } = await searchParams;
  return <><h1>Criar conta</h1>{msg[m] && <p role="status">{msg[m]}</p>}
    <form action={signUp}><Fields /><button>Criar conta</button></form><Link href="/entrar">Já tenho conta</Link></>;
}
