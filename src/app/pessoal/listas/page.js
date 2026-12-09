import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { addList, addItem, toggleItem } from '@/server/pessoal';
import Remove from '../remove';

export default async function Page() {
  const u = await requireUser();
  const lists = await q('select * from lists where user_id=$1 order by id', [u.id]);
  const items = await q('select i.* from list_items i join lists l on l.id=i.list_id where l.user_id=$1 order by i.id', [u.id]);
  return <><h1>Compras e checklists</h1>
    {lists.map((l) => <section key={l.id}>
      <h2>{l.name}</h2><p>{l.kind === 'compra' ? 'Lista de compras' : 'Checklist de serviço'}</p>
      {items.filter((i) => i.list_id === l.id).map((i) => <article key={i.id}>
        <form action={toggleItem}><input type="hidden" name="id" value={i.id} />
          <button aria-pressed={i.done}>{i.done ? '✅' : '⬜'} {i.text}</button></form>
        <Remove type="item" id={i.id} /></article>)}
      <form action={addItem}><input type="hidden" name="id" value={l.id} />
        <label>Novo item<input name="text" required maxLength={80} /></label><button>Adicionar item</button></form>
      <Remove type="list" id={l.id} />
    </section>)}
    <h2>Nova lista</h2>
    <form action={addList}>
      <label>Nome<input name="name" required maxLength={80} /></label>
      <label>Tipo<select name="kind"><option value="compra">Compras</option><option value="servico">Serviço</option></select></label>
      <button>Criar lista</button></form></>;
}
