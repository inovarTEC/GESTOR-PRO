import Link from 'next/link';
const tabs = [['/trabalho/agenda', '📅 Agenda'], ['/trabalho/caixa', '📊 Resultado'], ['/trabalho/ferramentas', '🛠️ Ferramentas']];
export default function TrabalhoTabs({ atual }) {
  return <div className="seg">{tabs.map(([h, n]) => <Link key={h} href={h} className={h === atual ? 'on' : ''}>{n}</Link>)}</div>;
}
