import { importBackup } from '@/server/importar';
const msg = {
  ok: 'Importação concluída. Confira seus dados antes de continuar.',
  invalido: 'Este arquivo não é um backup válido.',
  senha: 'Gere no app antigo um backup sem senha e envie novamente.',
  cheio: 'A importação só funciona com a área Pessoal ainda vazia. Nada foi alterado.',
};
export default async function Page({ searchParams }) {
  const { m } = await searchParams;
  return <><h1>Backup</h1>{msg[m] && <p role="status">{msg[m]}</p>}
    <p><a href="/pessoal/backup/baixar" download>Baixar meus dados</a></p>
    <h2>Importar do app antigo</h2>
    <p>Use um backup sem senha, de até 3 MB. Dados de trabalho, despensa e agendamentos ainda não são importados, então guarde o arquivo.</p>
    <form action={importBackup}><label>Arquivo de backup<input name="file" type="file" accept=".json,application/json" required /></label>
      <button>Importar</button></form></>;
}
