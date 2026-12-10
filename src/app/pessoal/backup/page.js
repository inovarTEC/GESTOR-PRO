import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { undoRestore } from '@/server/importar';
import Restaurar from './Restaurar';
const msg = {
  ok: '✅ Backup restaurado. Confira seus dados. Se algo estiver errado, use Desfazer.',
  desfeito: '↩ Restauração desfeita. Seus dados anteriores voltaram.',
  invalido: 'Este arquivo não é um backup válido ou está corrompido. Nada foi alterado.',
  senha: 'Backup com senha: informe a senha para abrir o arquivo.',
};
export default async function Page({ searchParams }) {
  const { m } = await searchParams, u = await requireUser();
  const [snap] = await q("select to_char(created_at at time zone 'America/Recife','DD/MM/YYYY HH24:MI') at from restore_snapshots where user_id=$1", [u.id]);
  return <>
    {msg[m] && <div className="al" role="status">{msg[m]}</div>}
    <div className="card"><div className="ct">💾 Baixar backup</div><small>Arquivo com todos os seus dados: veículos, casa, contas, plano, objetivos e trabalho.</small>
      <p><a className="act" href="/pessoal/backup/baixar" download><strong>⬇️ Baixar meus dados</strong></a></p></div>
    <Restaurar />
    {snap && <form action={undoRestore} className="card"><div className="ct">↩ Desfazer restauração</div><small>Volta os dados como estavam antes da restauração de {snap.at}.</small><button className="s">Desfazer</button></form>}</>;
}
