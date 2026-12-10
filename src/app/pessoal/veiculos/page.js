import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { addVehicle, setKm } from '@/server/pessoal';
import { addExpense } from '@/server/plano';
import Sheet from '@/components/Sheet';
import Del from '@/components/Del';
import { brl } from '@/lib/format';
const kinds = { carro: ['🚘', 'Carro'], moto: ['🏍️', 'Moto'], bike: ['🚲', 'Bicicleta'] };

export default async function Page() {
  const u = await requireUser();
  const rows = await q("select v.*, coalesce((select sum(amount) from expenses e where e.vehicle_id=v.id and to_char(e.spent_on,'YYYY-MM')=$2),0) as spent from vehicles v where v.user_id=$1 order by v.id", [u.id, month()]);
  return <div className="card"><div className="ct">Seus veículos</div>
    {rows.map((v) => <div className="it" key={v.id} style={{ display: 'block' }}>
      <div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}><b>{kinds[v.kind][0]} {v.name}</b><span>{brl(v.spent)} no mês</span></div>
      <small>{v.km.toLocaleString('pt-BR')} km</small>
      <form action={setKm}><input type="hidden" name="id" value={v.id} /><div className="row"><input name="km" type="number" min="0" defaultValue={v.km} key={v.km} required /><button className="s">Salvar km</button></div></form>
      <Sheet className="act" closeOnSubmit title={`Gasto: ${v.name}`} label={<strong>🧾 Registrar gasto</strong>}>
        <form action={addExpense}><input type="hidden" name="vehicle" value={v.id} /><input name="description" placeholder="Ex.: combustível, oficina, IPVA" required maxLength={80} />
          <div className="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required /><input name="date" type="date" required /></div><button>Registrar gasto</button></form></Sheet>
      <Del type="vehicle" id={v.id} /></div>)}
    {!rows.length && <div className="emp">Nenhum veículo ainda. Escolha a categoria para cadastrar o primeiro.</div>}
    <div className="g2" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginTop: 12 }}>{Object.entries(kinds).map(([k, [i, n]]) =>
      <Sheet key={k} className="act" closeOnSubmit title={`${i} Novo ${n.toLowerCase()}`} label={<strong>{i}<br />{n}</strong>}>
        <form action={addVehicle}><input type="hidden" name="kind" value={k} /><label>Nome</label><input name="name" placeholder="Ex.: Gol, CG 160" required maxLength={80} />
          <label>Quilometragem</label><input name="km" type="number" min="0" defaultValue="0" /><button>Adicionar {n.toLowerCase()}</button></form></Sheet>)}</div></div>;
}
