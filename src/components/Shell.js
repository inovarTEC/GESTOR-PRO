import Link from 'next/link';
import Nav from './Nav';
import Ajustes from './Ajustes';
export default function Shell({ esp, items, children }) {
  return <div data-esp={esp}>
    <header className="hd"><h1>🚘 AutoGestor Pro</h1>
      <div className="ha"><Ajustes /><Link className="ib" href={`/${esp}`} aria-label="Avisos">🔔</Link></div>
      <div className="espb"><Link href="/pessoal" className={esp === 'pessoal' ? 'on' : ''}>👤 Pessoal</Link>
        <Link href="/trabalho" className={esp === 'trabalho' ? 'on' : ''}>🛠️ Trabalho</Link></div></header>
    <main className="tab on">{children}</main><Nav items={items} /></div>;
}
