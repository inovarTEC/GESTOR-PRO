import Shell from '@/components/Shell';
const items = [{ href: '/trabalho', icon: '📊', label: 'Início' }, { href: '/trabalho/veiculos', icon: '🚘', label: 'Veículos' },
  { href: '/trabalho/clientes', icon: '👥', label: 'Clientes' },
  { href: '/trabalho/agenda', icon: '👷', label: 'Trabalho', also: ['/trabalho/caixa', '/trabalho/ferramentas'] }];
export default function Layout({ children }) { return <Shell esp="trabalho" items={items}>{children}</Shell>; }
