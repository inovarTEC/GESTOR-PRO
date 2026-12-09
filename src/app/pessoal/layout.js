import Link from 'next/link';
import './pessoal.css';
export default function Layout({ children }) {
  return <><nav><Link href="/painel">Painel</Link><Link href="/pessoal">Contas</Link>
    <Link href="/pessoal/veiculos">Veículos</Link><Link href="/pessoal/listas">Listas</Link><Link href="/pessoal/gastos">Gastos</Link><Link href="/pessoal/plano">Plano</Link><Link href="/pessoal/backup">Backup</Link></nav>{children}</>;
}
