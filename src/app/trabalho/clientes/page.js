import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { addClient } from '@/server/trabalho';
import Drop from '../drop';

export default async function Page() {
  const u = await requireUser();
  const rows = await q('select * from clients where user_id=$1 order by name', [u.id]);
  return <><h1>Clientes</h1>
    <form action={addClient}>
      <label>Nome<input name="name" required maxLength={80} /></label>
      <label>Telefone<input name="phone" type="tel" maxLength={20} /></label>
      <label>Endereço<input name="address" maxLength={80} /></label>
      <button>Cadastrar cliente</button></form>
    {rows.map((c) => <article key={c.id}><strong>{c.name}</strong><div>{c.phone}</div><div>{c.address}</div>
      <Drop type="client" id={c.id} warn="Os agendamentos e pagamentos deste cliente também serão apagados." /></article>)}</>;
}
