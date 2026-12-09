import Link from 'next/link';
import '../pessoal/pessoal.css';
export default function Layout({ children }) {
  return <><nav><Link href="/painel">Painel</Link><Link href="/trabalho">Agenda</Link>
    <Link href="/trabalho/clientes">Clientes</Link><Link href="/trabalho/caixa">Ganhos e gastos</Link></nav>{children}</>;
}
