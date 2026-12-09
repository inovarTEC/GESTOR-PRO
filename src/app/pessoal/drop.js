import { drop } from '@/server/plano';
export default function Drop({ type, id }) {
  return <details><summary>Excluir</summary>
    <form action={drop}><input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
      <button>Confirmar exclusão</button></form></details>;
}
