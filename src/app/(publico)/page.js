import Link from 'next/link';
export default function Home() {
  return <><h1>AutoGestor Pro</h1><p>Sua vida pessoal e seu trabalho organizados. Teste tudo por 14 dias, sem cartão.</p>
    <p><Link href="/cadastro">Criar conta</Link></p><p><Link href="/entrar">Já tenho conta</Link></p></>;
}
