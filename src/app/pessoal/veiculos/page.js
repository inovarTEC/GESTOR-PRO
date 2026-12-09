import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { addVehicle, setKm } from '@/server/pessoal';
import Remove from '../remove';
const kinds = { carro: 'Carro', moto: 'Moto', bike: 'Bicicleta' };

export default async function Page() {
  const u = await requireUser();
  const rows = await q('select * from vehicles where user_id=$1 order by id', [u.id]);
  return <><h1>Veículos</h1>
    {!rows.length && <p>Cadastre seu primeiro veículo abaixo.</p>}
    {rows.map((v) => <article key={v.id}>
      <strong>{v.name}</strong><div>{kinds[v.kind]}</div>
      <form action={setKm}><input type="hidden" name="id" value={v.id} />
        <label>Quilometragem<input name="km" type="number" min="0" defaultValue={v.km} key={v.km} required /></label>
        <button>Salvar quilometragem</button></form>
      <Remove type="vehicle" id={v.id} />
    </article>)}
    <form action={addVehicle}>
      <label>Tipo<select name="kind">{Object.entries(kinds).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label>Nome<input name="name" required maxLength={80} /></label>
      <label>Quilometragem<input name="km" type="number" min="0" defaultValue="0" /></label>
      <button>Adicionar veículo</button></form></>;
}
