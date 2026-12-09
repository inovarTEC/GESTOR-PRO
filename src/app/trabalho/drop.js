import { dropWork } from '@/server/trabalho';
export default function Drop({ type, id, warn }) {
  return <details><summary>Excluir</summary>{warn && <p>{warn}</p>}
    <form action={dropWork}><input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
      <button>Confirmar exclusão</button></form></details>;
}
