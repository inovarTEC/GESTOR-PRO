import './globals.css';
export const metadata = { title: 'AutoGestor Pro', description: 'Gestão pessoal e profissional' };
export default function Layout({ children }) {
  return <html lang="pt-BR"><body><main>{children}</main></body></html>;
}
