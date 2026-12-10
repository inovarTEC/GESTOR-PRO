import { remove } from '@/server/pessoal';
import { drop } from '@/server/plano';
import { dropWork } from '@/server/trabalho';
import { dropCasa } from '@/server/casa';
const action = (t) => (['purchase', 'pantry', 'product'].includes(t) ? dropCasa : ['bill', 'list', 'item'].includes(t) ? remove
  : ['client', 'appointment', 'entry', 'apitem', 'checklist', 'step'].includes(t) ? dropWork : drop);
// Exclusão sempre com confirmação. "extra" permite enviar campos ocultos adicionais.
export default function Del({ type, id, act, warn, label = '🗑 Excluir', extra }) {
  return <details className="del"><summary>{label}</summary>
    <form action={act ?? action(type)}><input type="hidden" name="type" value={type ?? ''} /><input type="hidden" name="id" value={id} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {warn && <small>{warn}</small>}<button>Confirmar exclusão</button></form></details>;
}
