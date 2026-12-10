import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { addClient } from '@/server/trabalho';
import Del from '@/components/Del';

export default async function Page() {
  const u = await requireUser();
  const rows = await q('select * from clients where user_id=$1 order by name', [u.id]);
  return <>
    <form action={addClient} className="card"><div className="ct">👥 Novo cliente</div>
      <input name="name" placeholder="Nome" required maxLength={80} /><input name="phone" type="tel" placeholder="Telefone" maxLength={20} />
      <input name="address" placeholder="Endereço" maxLength={80} /><button>Cadastrar cliente</button></form>
    <div className="card"><div className="ct">Clientes ({rows.length})</div>
      {!rows.length && <div className="emp">Nenhum cliente ainda.</div>}
      {rows.map((c) => <div className="it" key={c.id}><div className="b"><div className="t"><span>{c.name}</span></div>
        <small>{c.phone}{c.phone && c.address && ' • '}{c.address}</small>
        <Del type="client" id={c.id} /><small>Excluir apaga também os atendimentos deste cliente.</small></div></div>)}</div></>;
}
