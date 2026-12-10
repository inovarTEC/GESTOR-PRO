import Shell from '@/components/Shell';
const items = [{ href: '/pessoal', icon: '📊', label: 'Início' }, { href: '/pessoal/veiculos', icon: '🚘', label: 'Veículos' },
  { href: '/pessoal/casa', icon: '🏠', label: 'Casa/Contas' }, { href: '/pessoal/plano', icon: '🎯', label: 'Plano' }];
export default function Layout({ children }) { return <Shell esp="pessoal" items={items}>{children}</Shell>; }
