import { remove } from '@/server/pessoal';
import { drop } from '@/server/plano';
import { dropWork } from '@/server/trabalho';
import { dropCasa } from '@/server/casa';
const action = (t) => (['purchase', 'pantry'].includes(t) ? dropCasa : ['bill', 'vehicle', 'list', 'item'].includes(t) ? remove : ['client', 'appointment', 'entry'].includes(t) ? dropWork : drop);
export default function Del({ type, id }) {
  return <details><summary>🗑 Excluir</summary>
    <form action={action(type)}><input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
      <button>Confirmar exclusão</button></form></details>;
}
