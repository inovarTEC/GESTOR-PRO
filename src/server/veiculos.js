'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { q, tx } from './db';
import { guard } from './planos';
import { requireUser, today } from './user';
import { text, id, int, money, ok, oneOf, date, split, plusMonths, groupKey } from './valid';

const refresh = () => { revalidatePath('/pessoal', 'layout'); revalidatePath('/trabalho', 'layout'); };
// Confere que o veículo é do usuário logado. Retorna o veículo ou null.
async function mine(uid, vid) {
  const [v] = await q('select * from vehicles where user_id=$1 and id=$2', [uid, vid]);
  return v ?? null;
}

export async function saveVehicle(f) {
  const u = await requireUser(), vid = id(f);
  const usage = oneOf(f, 'usage', ['pessoal', 'trabalho'], 'pessoal'), kind = oneOf(f, 'kind', ['carro', 'moto', 'bike'], 'carro');
  const name = text(f, 'name', 60), brand = text(f, 'brand', 40), model = text(f, 'model', 40);
  const year = int(f, 'year', 1900, 2100, null), km = int(f, 'km', 0, 5000000, 0), electric = kind === 'bike' && f.get('electric') === 'on';
  if (!name) return;
  if (vid) {
    const v = await mine(u.id, vid);
    if (!v) return;
    await q('update vehicles set kind=$3,name=$4,brand=$5,model=$6,year=$7,usage=$8,km=greatest(km,$9),electric=$10 where user_id=$1 and id=$2',
      [u.id, vid, kind, name, brand, model, year, usage, km, electric]);
    refresh();
    redirect(`/${usage}/veiculos/${vid}`);
  }
  await guard(usage === 'trabalho' ? 'workVehicles' : 'vehicles');
  const [v] = await q('insert into vehicles (user_id,kind,name,brand,model,year,usage,km,km_start,electric) values ($1,$2,$3,$4,$5,$6,$7,$8,$8,$9) returning id',
    [u.id, kind, name, brand, model, year, usage, km, electric]);
  refresh();
  redirect(`/${usage}/veiculos/${v.id}`);
}

export async function setKm(f) {
  const u = await requireUser(), km = int(f, 'km', 0, 5000000, -1);
  if (km < 0) return;
  await q('update vehicles set km=$3 where user_id=$1 and id=$2', [u.id, id(f), km]);
  refresh();
}

export async function dropVehicle(f) {
  const u = await requireUser(), v = await mine(u.id, id(f));
  if (!v) return;
  await tx(async (r) => {
    await r('delete from expenses where user_id=$1 and vehicle_id=$2', [u.id, v.id]); // registros do veículo não viram gasto da casa
    await r('delete from vehicles where user_id=$1 and id=$2', [u.id, v.id]);
  });
  refresh();
  redirect(`/${v.usage}/veiculos`);
}

// Abastecimento, oficina ou IPVA. Cada formulário começa com 1 parcela (corrige parcelas herdadas).
export async function addRecord(f) {
  const u = await requireUser(), v = await mine(u.id, id(f, 'vehicle'));
  if (!v) return;
  const kind = oneOf(f, 'kind', ['combustivel', 'oficina', 'ipva'], null), day = date(f, 'date', { dflt: today() });
  if (!kind || !day) return;
  const place = text(f, 'place', 60), mechanic = text(f, 'mechanic', 60), desc = text(f, 'description', 80);
  let parts = 0, labor = 0, amount, liters = null, odo = null;
  if (kind === 'oficina') {
    parts = money(f, 'parts', { allowZero: true }); labor = money(f, 'labor', { allowZero: true });
    if (!ok(parts) || !ok(labor)) return;
    amount = Math.round((parts + labor) * 100) / 100;
  } else amount = money(f, 'amount');
  if (!ok(amount) || amount <= 0) return;
  if (kind === 'combustivel') {
    const l = Number(String(f.get('liters') ?? '').replace(',', '.'));
    liters = l > 0 && l < 2000 ? Math.round(l * 100) / 100 : null;
    odo = int(f, 'odometer', 0, 5000000, null);
  }
  const n = kind === 'combustivel' ? 1 : int(f, 'parcels', 1, 24, 1), pending = kind === 'oficina' && f.get('pending') === 'on';
  const label = desc || (kind === 'combustivel' ? 'Abastecimento' : kind === 'oficina' ? 'Oficina e peças' : 'IPVA e taxas');
  const P = split(amount, n), PP = split(parts, n), PL = split(labor, n), g = n > 1 ? groupKey() : null;
  await tx(async (run) => {
    for (let i = 0; i < n; i++) {
      await run(`insert into expenses (user_id,vehicle_id,description,amount,spent_on,category,payment,kind,place,mechanic,parts,labor,liters,odometer,pending,group_key,parcel_no,parcel_total)
        values ($1,$2,$3,$4,$5,'Veículo',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [u.id, v.id, n > 1 ? `${label} (${i + 1}/${n})` : label, P[i], plusMonths(day, i), n > 1 ? 'Cartão de crédito' : 'À vista', kind, place, mechanic,
        kind === 'oficina' ? PP[i] : 0, kind === 'oficina' ? PL[i] : 0, liters, odo, pending, g, i + 1, n]);
    }
    if (odo && odo > v.km) await run('update vehicles set km=$3 where user_id=$1 and id=$2', [u.id, v.id, odo]);
  });
  refresh();
}

export async function editRecord(f) {
  const u = await requireUser(), rid = id(f), day = date(f, 'date');
  const [r] = await q("select * from expenses where user_id=$1 and id=$2 and vehicle_id is not null and kind in ('combustivel','oficina','ipva','outro') and parcel_total=1", [u.id, rid]);
  if (!r || !day) return;
  let parts = 0, labor = 0, amount;
  if (r.kind === 'oficina') {
    parts = money(f, 'parts', { allowZero: true }); labor = money(f, 'labor', { allowZero: true });
    if (!ok(parts) || !ok(labor)) return;
    amount = Math.round((parts + labor) * 100) / 100;
  } else amount = money(f, 'amount');
  if (!ok(amount) || amount <= 0) return;
  const l = Number(String(f.get('liters') ?? '').replace(',', '.'));
  await q('update expenses set description=$3,place=$4,mechanic=$5,amount=$6,parts=$7,labor=$8,spent_on=$9,liters=$10,odometer=$11 where user_id=$1 and id=$2',
    [u.id, rid, text(f, 'description', 80) || r.description, text(f, 'place', 60), text(f, 'mechanic', 60), amount, parts, labor, day,
      r.kind === 'combustivel' && l > 0 && l < 2000 ? l : null, r.kind === 'combustivel' ? int(f, 'odometer', 0, 5000000, null) : null]);
  refresh();
}

export async function payRecord(f) {
  const u = await requireUser();
  await q('update expenses set pending=false, spent_on=$3 where user_id=$1 and id=$2 and pending', [u.id, id(f), today()]);
  refresh();
}

// Compra parcelada: apaga todas as parcelas juntas.
export async function dropRecord(f) {
  const u = await requireUser(), [r] = await q('select id,group_key from expenses where user_id=$1 and id=$2', [u.id, id(f)]);
  if (!r) return;
  if (r.group_key) await q('delete from expenses where user_id=$1 and group_key=$2', [u.id, r.group_key]);
  else await q('delete from expenses where user_id=$1 and id=$2', [u.id, r.id]);
  refresh();
}

export async function saveInsurance(f) {
  const u = await requireUser(), v = await mine(u.id, id(f, 'vehicle'));
  const insurer = text(f, 'insurer', 60), total = money(f, 'total'), n = int(f, 'parcels', 1, 24, 1), first = date(f, 'first_due'), ends = date(f, 'ends_on');
  if (!v || !insurer || !ok(total) || !first) return;
  await q(`insert into vehicle_insurance (vehicle_id,user_id,insurer,coverage,policy,total,parcels,first_due,ends_on) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    on conflict (vehicle_id) do update set insurer=$3,coverage=$4,policy=$5,total=$6,parcels=$7,first_due=$8,ends_on=$9`,
  [v.id, u.id, insurer, text(f, 'coverage', 60), text(f, 'policy', 40), total, n, first, ends]);
  refresh();
}
export async function saveFinancing(f) {
  const u = await requireUser(), v = await mine(u.id, id(f, 'vehicle'));
  const bank = text(f, 'bank', 60), parcel = money(f, 'parcel'), n = int(f, 'parcels', 1, 120, 1), first = date(f, 'first_due'), before = int(f, 'paid_before', 0, 120, 0);
  if (!v || !bank || !ok(parcel) || !first || before > n) return;
  await q(`insert into vehicle_financing (vehicle_id,user_id,bank,parcel,parcels,first_due,paid_before) values ($1,$2,$3,$4,$5,$6,$7)
    on conflict (vehicle_id) do update set bank=$3,parcel=$4,parcels=$5,first_due=$6,paid_before=$7`, [v.id, u.id, bank, parcel, n, first, before]);
  refresh();
}
export async function dropContract(f) {
  const u = await requireUser(), t = oneOf(f, 'type', ['seg', 'fin'], null), vid = id(f, 'vehicle');
  if (!t) return;
  await q(`delete from ${t === 'seg' ? 'vehicle_insurance' : 'vehicle_financing'} where user_id=$1 and vehicle_id=$2`, [u.id, vid]);
  refresh();
}
// Marca/desmarca uma parcela de seguro (seg) ou financiamento (fin). A parcela paga vira despesa do veículo.
export async function toggleParcel(f) {
  const u = await requireUser(), t = oneOf(f, 'type', ['seg', 'fin'], null), vid = id(f, 'vehicle'), n = int(f, 'n', 0, 119, -1);
  if (!t || n < 0) return;
  const ref = `${t}:${vid}:${n}`;
  const del = await q('delete from expenses where user_id=$1 and ref=$2 returning 1', [u.id, ref]);
  if (!del.length) {
    if (t === 'seg') {
      const [s] = await q('select * from vehicle_insurance where user_id=$1 and vehicle_id=$2', [u.id, vid]);
      if (!s || n >= s.parcels) return;
      await q(`insert into expenses (user_id,vehicle_id,description,amount,spent_on,category,kind,place,ref) values ($1,$2,$3,$4,$5,'Veículo','seguro',$6,$7)`,
        [u.id, vid, `Seguro: parcela ${n + 1}/${s.parcels}`, split(Number(s.total), s.parcels)[n], today(), s.insurer, ref]);
    } else {
      const [s] = await q('select * from vehicle_financing where user_id=$1 and vehicle_id=$2', [u.id, vid]);
      if (!s || n >= s.parcels || n < s.paid_before) return; // parcelas pagas antes do app não geram despesa
      await q(`insert into expenses (user_id,vehicle_id,description,amount,spent_on,category,kind,place,ref) values ($1,$2,$3,$4,$5,'Veículo','financiamento',$6,$7)`,
        [u.id, vid, `Financiamento: parcela ${n + 1}/${s.parcels}`, s.parcel, today(), s.bank, ref]);
    }
  }
  refresh();
}

export async function addReminder(f) {
  const u = await requireUser(), v = await mine(u.id, id(f, 'vehicle'));
  const name = text(f, 'name', 60), every = int(f, 'every_km', 1, 500000, 0), last = int(f, 'last_km', 0, 5000000, null);
  if (!v || !name || !every) return;
  if (last !== null && last > v.km) return; // a última troca não pode passar do km atual
  await q('insert into vehicle_reminders (user_id,vehicle_id,name,every_km,last_km) select $1,$2,$3,$4,$5 where (select count(*) from vehicle_reminders where vehicle_id=$2) < 10',
    [u.id, v.id, name, every, last ?? v.km]);
  refresh();
}
export async function reminderDone(f) {
  const u = await requireUser();
  await q('update vehicle_reminders r set last_km=v.km from vehicles v where v.id=r.vehicle_id and r.user_id=$1 and r.id=$2', [u.id, id(f)]);
  refresh();
}
export async function addTask(f) {
  const u = await requireUser(), v = await mine(u.id, id(f, 'vehicle')), t = text(f, 'text', 80);
  if (v && t) await q('insert into vehicle_tasks (user_id,vehicle_id,text) values ($1,$2,$3)', [u.id, v.id, t]);
  refresh();
}
export async function toggleTask(f) {
  const u = await requireUser();
  await q('update vehicle_tasks set done = not done where user_id=$1 and id=$2', [u.id, id(f)]);
  refresh();
}
export async function dropVehItem(f) {
  const u = await requireUser(), t = { reminder: 'vehicle_reminders', task: 'vehicle_tasks' }[text(f, 'type')];
  if (t) await q(`delete from ${t} where user_id=$1 and id=$2`, [u.id, id(f)]);
  refresh();
}
