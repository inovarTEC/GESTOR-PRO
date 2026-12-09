import { remove } from '@/server/pessoal';
export default function Remove({ type, id }) {
  return <details><summary>Excluir</summary>
    <form action={remove}><input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
      <button>Confirmar exclusão</button></form></details>;
}
