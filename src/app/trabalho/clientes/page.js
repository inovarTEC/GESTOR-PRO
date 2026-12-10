import Link from 'next/link';
import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { addClient } from '@/server/trabalho';
import { TOTAL, plain } from '@/server/trabalhoQ';
import { brl, onlyDigits } from '@/lib/format';

export default async function Page({ searchParams }) {
  const { busca = '' } = await searchParams, u = await requireUser();
  const rows = await q(`select c.*, count(a.id) filter (where a.deleted_at is null) n,
    coalesce(sum(${TOTAL}) filter (where a.deleted_at is null and a.paid_on is not null),0) pago,
    coalesce(sum(${TOTAL}) filter (where a.deleted_at is null and a.status='atendido' and a.paid_on is null),0) receber
    from clients c left join appointments a on a.client_id=c.id where c.user_id=$1 group by c.id order by c.name`, [u.id]);
  const b = plain(String(busca).slice(0, 60)), d = onlyDigits(busca);
  const list = b ? rows.filter((c) => plain(c.name).includes(b) || (d.length >= 3 && onlyDigits(c.phone).includes(d))) : rows;
  return <>
    <form className="card" method="get"><div className="ct">🔎 Buscar cliente</div><div className="row"><input name="busca" defaultValue={busca} placeholder="Nome ou parte do telefone" maxLength={60} /><button className="s">Buscar</button></div></form>
    <div className="card"><div className="ct">Clientes ({list.length})</div>
      {!list.length && <div className="emp">{b ? 'Nenhum cliente encontrado.' : 'Nenhum cliente ainda. Eles aparecem ao agendar atendimentos.'}</div>}
      {list.map((c) => <Link className="it" key={c.id} href={`/trabalho/clientes/${c.id}`}><div className="b"><div className="t"><span>{c.name}</span><span>{brl(c.pago)}</span></div>
        <small>{c.n} atendimento(s){Number(c.receber) ? ` • a receber ${brl(c.receber)}` : ''}{c.phone ? ` • ${c.phone}` : ''}</small></div></Link>)}</div>
    <details className="card"><summary className="ct">+ Cadastrar cliente</summary><form action={addClient}>
      <input name="name" placeholder="Nome" required maxLength={80} /><input name="phone" type="tel" placeholder="Telefone" maxLength={20} />
      <input name="address" placeholder="Endereço" maxLength={120} /><button>Cadastrar cliente</button></form></details></>;
}
