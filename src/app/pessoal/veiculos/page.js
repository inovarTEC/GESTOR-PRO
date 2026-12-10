import { q } from '@/server/db';
import { requireUser, month } from '@/server/user';
import { addVehicle, setKm } from '@/server/pessoal';
import { addExpense } from '@/server/plano';
import Del from '@/components/Del';
import { brl } from '@/lib/format';
const kinds = { carro: '🚘 Carro', moto: '🏍️ Moto', bike: '🚲 Bicicleta' };

export default async function Page() {
  const u = await requireUser();
  const rows = await q("select v.*, coalesce((select sum(amount) from expenses e where e.vehicle_id=v.id and to_char(e.spent_on,'YYYY-MM')=$2),0) as spent from vehicles v where v.user_id=$1 order by v.id", [u.id, month()]);
  return <>
    <div className="card"><div className="ct">Seus veículos</div>
      {!rows.length && <div className="emp">Nenhum veículo ainda. Cadastre o primeiro abaixo.</div>}
      {rows.map((v) => <div className="it" key={v.id} style={{ display: 'block' }}>
        <div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}><b>{kinds[v.kind]} {v.name}</b><span>{brl(v.spent)} no mês</span></div>
        <form action={setKm}><input type="hidden" name="id" value={v.id} />
          <label>Quilometragem</label><div className="row"><input name="km" type="number" min="0" defaultValue={v.km} key={v.km} required /><button className="s">Salvar</button></div></form>
        <form action={addExpense}><input type="hidden" name="vehicle" value={v.id} />
          <label>Novo gasto do veículo</label><input name="description" placeholder="Ex.: combustível, oficina" required maxLength={80} />
          <div className="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="Valor (R$)" required /><input name="date" type="date" required /></div>
          <button className="s">Registrar gasto</button></form>
        <Del type="vehicle" id={v.id} /></div>)}</div>
    <form action={addVehicle} className="card"><div className="ct">Novo veículo</div>
      <select name="kind">{Object.entries(kinds).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
      <label>Nome</label><input name="name" required maxLength={80} />
      <label>Quilometragem</label><input name="km" type="number" min="0" defaultValue="0" /><button>Adicionar veículo</button></form></>;
}
