import { cookies } from 'next/headers';
import './globals.css';
export const metadata = { title: 'AutoGestor Pro', description: 'Gestão pessoal e profissional' };
export default async function Layout({ children }) {
  const t = (await cookies()).get('tema')?.value;
  return <html lang="pt-BR" data-theme={['executivo', 'noturno', 'facil'].includes(t) ? t : 'noturno'}>
    <body><div className="app">{children}</div></body></html>;
}
